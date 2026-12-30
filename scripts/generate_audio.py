#!/usr/bin/env python3
"""
Generate real voiceover audio and word-level caption timings for episodes.

For each episode JSON it:
  1. Builds the narration text (from an optional top-level "script" string, or
     by concatenating the captionBeats' text across scenes).
  2. Synthesises public/audio/<slug>.mp3 with edge-tts using a calm, warm male
     voice (en-US-AndrewNeural).
  3. Captures WordBoundary timing events from edge-tts.
  4. Rewrites the episode's captionBeats[] so each beat is phrase-aligned to the
     exact spoken timing (the karaoke-style navy captions then track speech),
     and updates durationSeconds to the real audio length.
  5. Re-times scenes[] proportionally so poses/props still span the clip.

Resilience (so flaky voice servers never break CI):
  - edge-tts is retried up to 3 times per voice with a short backoff, and falls
    back across voices: en-US-AndrewNeural -> en-US-GuyNeural -> en-US-BrianNeural.
    ConnectionClosedBeforeAudio and similar transient network errors are caught.
  - If every edge-tts voice still fails (e.g. the GitHub Actions IP is blocked),
    it falls back to gTTS, then to Gemini TTS (GEMINI_API_KEY). These engines
    don't emit word boundaries, so word timings are estimated evenly across the
    narration using the real audio duration measured by ffprobe. A clear warning
    is logged; the run does not crash.

Graceful degradation: if no TTS engine is available at all (e.g. fully offline
with nothing installed), the script prints a notice, (re)creates silent
placeholder MP3s via make-silent-mp3.mjs so renders still work, and leaves the
JSON untouched.

Usage:
  python3 scripts/generate_audio.py                 # all episodes
  python3 scripts/generate_audio.py gps-relativity  # one slug (or several)
"""

from __future__ import annotations

import asyncio
import base64
import json
import math
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EPISODES_DIR = ROOT / "episodes"
AUDIO_DIR = ROOT / "public" / "audio"

# Calm, warm male voices, tried in order. If one voice's server is flaky we
# fall through to the next before giving up on edge-tts entirely.
VOICES = ["en-US-AndrewNeural", "en-US-GuyNeural", "en-US-BrianNeural"]
# A touch slower + warmer reads better for short explainer facts.
RATE = "-4%"
PITCH = "-2Hz"

# Retry policy for a single edge-tts voice.
MAX_RETRIES = 3
BACKOFF_SECONDS = 1.5  # grows per attempt: 1.5s, 3s, 4.5s


def slug_from_path(p: Path) -> str:
    return p.stem


def build_narration(cfg: dict) -> str:
    """Prefer an explicit 'script'; otherwise join the caption beats in order."""
    script = cfg.get("script")
    if isinstance(script, str) and script.strip():
        return re.sub(r"\s+", " ", script).strip()
    beats = cfg.get("captionBeats", [])
    parts = [b.get("text", "").strip() for b in beats if b.get("text", "").strip()]
    # Join phrases into sentences so the TTS prosody flows naturally.
    text = ". ".join(parts)
    text = re.sub(r"\.\s*\.", ".", text)  # collapse accidental double periods
    return text.strip()


def pick_highlight(text: str) -> str | None:
    """Choose a sensible highlight word: the longest alphanumeric token."""
    words = re.findall(r"[A-Za-z0-9][A-Za-z0-9,\.]*", text)
    if not words:
        return None
    # Prefer numbers, then the longest word.
    numbers = [w for w in words if re.search(r"\d", w)]
    candidate = (numbers or sorted(words, key=len, reverse=True))[0]
    return candidate.strip(".,")


async def synth_edge_once(text: str, voice: str, out_mp3: Path):
    """One edge-tts attempt for a single voice. Returns (duration, word_events).

    Raises on any streaming error (caller handles retries/fallback). Writes to a
    temp file first so a half-written stream never leaves a corrupt MP3 behind.
    """
    import edge_tts

    communicate = edge_tts.Communicate(text, voice, rate=RATE, pitch=PITCH)
    word_events: list[dict] = []
    out_mp3.parent.mkdir(parents=True, exist_ok=True)
    tmp = out_mp3.with_suffix(out_mp3.suffix + ".part")
    got_audio = False
    with open(tmp, "wb") as f:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
                got_audio = True
            elif chunk["type"] == "WordBoundary":
                # edge-tts times are in 100ns units.
                word_events.append(
                    {
                        "text": chunk["text"],
                        "start": chunk["offset"] / 1e7,
                        "duration": chunk["duration"] / 1e7,
                    }
                )
    if not got_audio:
        tmp.unlink(missing_ok=True)
        raise RuntimeError("edge-tts produced no audio")
    tmp.replace(out_mp3)

    duration = 0.0
    if word_events:
        last = word_events[-1]
        duration = last["start"] + last["duration"]
    return duration, word_events


def _is_transient_tts_error(exc: Exception) -> bool:
    """Treat edge-tts connection drops / network blips as retryable."""
    name = type(exc).__name__
    transient_names = {
        "ConnectionClosedBeforeAudio",
        "ConnectionClosed",
        "ConnectionClosedError",
        "ConnectionClosedOK",
        "WebSocketException",
        "InvalidHandshake",
        "TimeoutError",
        "ClientConnectorError",
        "NoAudioReceived",
    }
    if name in transient_names:
        return True
    return isinstance(exc, (ConnectionError, asyncio.TimeoutError, OSError, RuntimeError))


async def synth_edge(text: str, out_mp3: Path):
    """Try each voice with retries + backoff. Returns (duration, words) or None."""
    for voice in VOICES:
        for attempt in range(1, MAX_RETRIES + 1):
            try:
                duration, words = await synth_edge_once(text, voice, out_mp3)
                if words and duration > 0:
                    if voice != VOICES[0] or attempt > 1:
                        print(f"    edge-tts ok via {voice} (attempt {attempt})")
                    return duration, words, voice
                raise RuntimeError("no word timings returned")
            except Exception as exc:  # noqa: BLE001 - we classify below
                transient = _is_transient_tts_error(exc)
                print(
                    f"    edge-tts {voice} attempt {attempt}/{MAX_RETRIES} "
                    f"failed: {type(exc).__name__}: {exc}"
                )
                if attempt < MAX_RETRIES and transient:
                    time.sleep(BACKOFF_SECONDS * attempt)
                    continue
                break  # move to the next voice
        print(f"    giving up on voice {voice}")
    return None


def ffprobe_duration(mp3: Path) -> float:
    """Measure an MP3's duration in seconds via ffprobe; 0.0 if unavailable."""
    if not shutil.which("ffprobe"):
        return 0.0
    try:
        out = subprocess.run(
            [
                "ffprobe", "-v", "error", "-show_entries", "format=duration",
                "-of", "default=noprint_wrappers=1:nokey=1", str(mp3),
            ],
            capture_output=True, text=True, check=True,
        )
        return float(out.stdout.strip() or 0.0)
    except Exception:
        return 0.0


def estimate_word_events(text: str, duration: float) -> list[dict]:
    """
    Spread word timings evenly across `duration` for engines that don't emit
    word boundaries (gTTS, Gemini TTS). Keeps captions roughly in sync.
    """
    words = [w for w in re.split(r"\s+", text.strip()) if w]
    if not words:
        return []
    if duration <= 0:
        # ~2.6 words/sec is a calm narration pace.
        duration = max(1.0, len(words) / 2.6)
    per = duration / len(words)
    events = []
    for i, w in enumerate(words):
        start = round(i * per, 3)
        events.append({"text": w, "start": start, "duration": round(per, 3)})
    return events


def synth_gtts(text: str, out_mp3: Path):
    """Fallback 1: gTTS. Returns (duration, words, 'gTTS') or None."""
    try:
        from gtts import gTTS
    except ImportError:
        return None
    try:
        out_mp3.parent.mkdir(parents=True, exist_ok=True)
        gTTS(text=text, lang="en", tld="com").save(str(out_mp3))
    except Exception as exc:  # noqa: BLE001
        print(f"    gTTS failed: {type(exc).__name__}: {exc}")
        return None
    duration = ffprobe_duration(out_mp3)
    return duration, estimate_word_events(text, duration), "gTTS"


def synth_gemini(text: str, out_mp3: Path):
    """Fallback 2: Gemini TTS via GEMINI_API_KEY. Returns tuple or None."""
    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        return None
    model = os.environ.get("GEMINI_TTS_MODEL", "gemini-2.5-flash-preview-tts")
    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"{model}:generateContent?key={api_key}"
    )
    body = {
        "contents": [{"parts": [{"text": text}]}],
        "generationConfig": {
            "responseModalities": ["AUDIO"],
            "speechConfig": {
                "voiceConfig": {
                    "prebuiltVoiceConfig": {"voiceName": "Charon"}
                }
            },
        },
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(body).encode("utf-8"),
        headers={"content-type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, ValueError) as exc:
        print(f"    Gemini TTS failed: {type(exc).__name__}: {exc}")
        return None

    try:
        part = data["candidates"][0]["content"]["parts"][0]
        b64 = part["inlineData"]["data"]
        mime = part["inlineData"].get("mimeType", "")
    except (KeyError, IndexError):
        print("    Gemini TTS returned no audio payload")
        return None

    raw = base64.b64decode(b64)
    # Gemini returns raw PCM (L16, usually 24kHz). Wrap as WAV, then let the
    # renderer read it directly. If it's already a container, write as-is.
    out_mp3.parent.mkdir(parents=True, exist_ok=True)
    if "pcm" in mime or "l16" in mime.lower() or mime.startswith("audio/L"):
        rate = 24000
        m = re.search(r"rate=(\d+)", mime)
        if m:
            rate = int(m.group(1))
        wav_path = out_mp3.with_suffix(".wav")
        _write_wav(wav_path, raw, rate)
        # Prefer an MP3 if ffmpeg is present; otherwise point audioPath at WAV.
        if shutil.which("ffmpeg"):
            try:
                subprocess.run(
                    ["ffmpeg", "-y", "-i", str(wav_path), str(out_mp3)],
                    capture_output=True, check=True,
                )
                wav_path.unlink(missing_ok=True)
                final = out_mp3
            except Exception:
                final = wav_path
        else:
            final = wav_path
    else:
        out_mp3.write_bytes(raw)
        final = out_mp3

    duration = ffprobe_duration(final)
    return duration, estimate_word_events(text, duration), f"Gemini TTS ({final.suffix[1:]})"


def _write_wav(path: Path, pcm: bytes, rate: int, channels: int = 1, bits: int = 16):
    """Write 16-bit PCM bytes into a minimal WAV container."""
    import struct

    byte_rate = rate * channels * bits // 8
    block_align = channels * bits // 8
    header = b"RIFF" + struct.pack("<I", 36 + len(pcm)) + b"WAVE"
    header += b"fmt " + struct.pack("<IHHIIHH", 16, 1, channels, rate, byte_rate, block_align, bits)
    header += b"data" + struct.pack("<I", len(pcm))
    path.write_bytes(header + pcm)


async def synthesize(text: str, out_mp3: Path):
    """
    Full resilient chain. Returns (duration, word_events, engine_label) or None.
    edge-tts (retry + voice fallback) -> gTTS -> Gemini TTS.
    """
    result = await synth_edge(text, out_mp3)
    if result:
        return result

    print("  edge-tts exhausted all voices; trying gTTS fallback.")
    result = synth_gtts(text, out_mp3)
    if result:
        print("  WARNING: used gTTS fallback; word timings are estimated, not exact.")
        return result

    print("  gTTS unavailable/failed; trying Gemini TTS fallback.")
    result = synth_gemini(text, out_mp3)
    if result:
        print("  WARNING: used Gemini TTS fallback; word timings are estimated, not exact.")
        return result

    return None


def group_into_beats(word_events: list[dict], max_words: int = 3) -> list[dict]:
    """
    Group word timing events into short caption beats (2-3 words) so the navy
    strips pop phrase by phrase, each tightly synced to speech.
    """
    beats: list[dict] = []
    i = 0
    n = len(word_events)
    while i < n:
        group = word_events[i : i + max_words]
        text = " ".join(w["text"] for w in group).strip()
        start = round(group[0]["start"], 3)
        end = round(group[-1]["start"] + group[-1]["duration"], 3)
        if end <= start:
            end = start + 0.4
        beat = {"start": start, "end": end, "text": text}
        hl = pick_highlight(text)
        if hl:
            beat["highlightWord"] = hl
        beats.append(beat)
        i += max_words
    return beats


def retime_scenes(scenes: list[dict], new_duration: float) -> list[dict]:
    """Scale existing scene boundaries to the new total duration."""
    if not scenes:
        return scenes
    old_duration = max((s.get("end", 0) for s in scenes), default=0) or new_duration
    factor = new_duration / old_duration if old_duration else 1.0
    retimed = []
    for s in scenes:
        t = dict(s)
        t["start"] = round(s["start"] * factor, 3)
        t["end"] = round(s["end"] * factor, 3)
        retimed.append(t)
    # Snap the final scene to the exact end.
    retimed[-1]["end"] = round(new_duration, 3)
    return retimed


def fallback_placeholders():
    """Regenerate silent placeholder audio so renders still work offline."""
    script = ROOT / "scripts" / "make-silent-mp3.mjs"
    try:
        subprocess.run(["node", str(script)], check=True, cwd=str(ROOT))
    except Exception as exc:  # pragma: no cover - best-effort fallback
        print(f"  (could not regenerate placeholders: {exc})")


async def process_episode(path: Path) -> bool:
    cfg = json.loads(path.read_text())
    slug = slug_from_path(path)
    narration = build_narration(cfg)
    if not narration:
        print(f"  skip {slug}: no narration text")
        return False

    out_mp3 = AUDIO_DIR / f"{slug}-vo.mp3"
    result = await synthesize(narration, out_mp3)
    if not result:
        print(
            f"  WARNING {slug}: every TTS engine failed; keeping existing audio "
            f"and leaving JSON unchanged (render still works)."
        )
        return False

    duration, words, engine = result
    if not words:
        print(f"  WARNING {slug}: no word timings from {engine}; left JSON unchanged")
        return False
    if duration <= 0:
        # Estimation fallbacks may lack a measured duration (no ffprobe); derive
        # one from the word events so captions/duration stay consistent.
        duration = words[-1]["start"] + words[-1]["duration"]

    # If a fallback wrote a .wav instead of .mp3, point audioPath at the real
    # file that exists on disk.
    audio_file = out_mp3 if out_mp3.exists() else out_mp3.with_suffix(".wav")
    cfg["audioPath"] = f"audio/{audio_file.name}"
    cfg["durationSeconds"] = round(math.ceil(duration * 10) / 10 + 0.3, 2)
    cfg["captionBeats"] = group_into_beats(words)
    if cfg.get("scenes"):
        cfg["scenes"] = retime_scenes(cfg["scenes"], cfg["durationSeconds"])

    path.write_text(json.dumps(cfg, indent=2) + "\n")
    print(
        f"  ok   {slug}: {cfg['durationSeconds']}s, "
        f"{len(cfg['captionBeats'])} beats via {engine} -> {audio_file.name}"
    )
    return True


async def main_async(targets: list[Path]):
    any_ok = False
    for path in targets:
        print(f"- {path.name}")
        if await process_episode(path):
            any_ok = True
    if not any_ok:
        print("No episodes updated.")


def main():
    args = sys.argv[1:]
    if args:
        targets = []
        for a in args:
            p = EPISODES_DIR / (a if a.endswith(".json") else f"{a}.json")
            if not p.exists():
                print(f"Episode not found: {p}")
                sys.exit(1)
            targets.append(p)
    else:
        targets = sorted(EPISODES_DIR.glob("*.json"))

    # Figure out which engines are even available before doing work.
    have_edge = _module_available("edge_tts")
    have_gtts = _module_available("gtts")
    have_gemini = bool(os.environ.get("GEMINI_API_KEY"))

    if not (have_edge or have_gtts or have_gemini):
        print(
            "No TTS engine available (edge-tts/gTTS not installed, no "
            "GEMINI_API_KEY); keeping silent placeholder audio.\n"
            "  Install a voice engine for real audio:  pip install edge-tts\n"
        )
        fallback_placeholders()
        return

    engines = []
    if have_edge:
        engines.append("edge-tts")
    if have_gtts:
        engines.append("gTTS")
    if have_gemini:
        engines.append("Gemini TTS")
    print(f"TTS engines available: {', '.join(engines)}")

    asyncio.run(main_async(targets))


def _module_available(name: str) -> bool:
    import importlib.util

    return importlib.util.find_spec(name) is not None


if __name__ == "__main__":
    main()
