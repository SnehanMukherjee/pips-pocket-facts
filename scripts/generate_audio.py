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

Graceful degradation: if edge-tts is not installed (e.g. offline), the script
prints a notice, (re)creates silent placeholder MP3s via make-silent-mp3.mjs so
renders still work, and leaves the JSON untouched. This means CI with edge-tts
produces synced speech, while a plain checkout still renders.

Usage:
  python3 scripts/generate_audio.py                 # all episodes
  python3 scripts/generate_audio.py gps-relativity  # one slug (or several)
"""

from __future__ import annotations

import asyncio
import json
import math
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EPISODES_DIR = ROOT / "episodes"
AUDIO_DIR = ROOT / "public" / "audio"
VOICE = "en-US-AndrewNeural"
# A touch slower + warmer reads better for short explainer facts.
RATE = "-4%"
PITCH = "-2Hz"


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


async def synth(text: str, out_mp3: Path):
    """Run edge-tts, returning (duration_seconds, word_events)."""
    import edge_tts  # imported lazily so missing lib is handled by caller

    communicate = edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH)
    word_events: list[dict] = []
    out_mp3.parent.mkdir(parents=True, exist_ok=True)
    with open(out_mp3, "wb") as f:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                # edge-tts times are in 100ns units.
                word_events.append(
                    {
                        "text": chunk["text"],
                        "start": chunk["offset"] / 1e7,
                        "duration": chunk["duration"] / 1e7,
                    }
                )
    duration = 0.0
    if word_events:
        last = word_events[-1]
        duration = last["start"] + last["duration"]
    return duration, word_events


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
    duration, words = await synth(narration, out_mp3)
    if not words or duration <= 0:
        print(f"  warn {slug}: no word timings returned; left JSON unchanged")
        return False

    cfg["audioPath"] = f"audio/{slug}-vo.mp3"
    cfg["durationSeconds"] = round(math.ceil(duration * 10) / 10 + 0.3, 2)
    cfg["captionBeats"] = group_into_beats(words)
    if cfg.get("scenes"):
        cfg["scenes"] = retime_scenes(cfg["scenes"], cfg["durationSeconds"])

    path.write_text(json.dumps(cfg, indent=2) + "\n")
    print(
        f"  ok   {slug}: {cfg['durationSeconds']}s, "
        f"{len(cfg['captionBeats'])} beats -> {out_mp3.name}"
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

    try:
        import edge_tts  # noqa: F401
    except ImportError:
        print(
            "edge-tts is not installed; keeping silent placeholder audio.\n"
            "  Install it for real voiceovers:  pip install edge-tts\n"
        )
        fallback_placeholders()
        return

    asyncio.run(main_async(targets))


if __name__ == "__main__":
    main()
