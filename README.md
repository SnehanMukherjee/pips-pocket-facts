# Pip's Pocket Facts — vertical reel template

A reusable, data-driven **9:16 (1080×1920, 30fps)** short-form video template
for the fun-fact reel channel *Pip's Pocket Facts*, built with
[Remotion](https://www.remotion.dev/) (React + TypeScript).

Each episode is described by a small JSON file. The template renders a tactile
layered-papercut collage: wavy plum background, a scalloped mustard band, a
die-cut sticker hook, the host **Pip** in interchangeable poses, optional
cutaway props, and word-by-word captions synced to the voiceover.

## Quick start

```bash
npm install                 # install dependencies (needs network access)
npm run studio              # open Remotion Studio to preview/scrub any episode
npm run render              # render the GPS & Relativity episode to out/
npm run render:all          # render every episode to out/<name>.mp4
npm run typecheck           # TypeScript check, no emit
npm run audio:placeholder   # (re)generate silent placeholder audio for all episodes
```

Render any single episode by its composition id:

```bash
npx remotion render GpsRelativity    out/gps-relativity.mp4
npx remotion render HoneyNeverSpoils out/honey-never-spoils.mp4
npx remotion render OctopusHearts    out/octopus-hearts.mp4
```

## Daily auto reel factory (2-minute setup)

This repo can build a brand-new, ready-to-post reel on its own every day:
Gemini writes the script, `edge-tts` speaks it with a warm male voice and
produces word-level caption timings, and Remotion renders the MP4 — all in
GitHub Actions. Here's the whole setup:

1. **Merge the render workflow.** PR #1 (`.github/workflows/render.yml`) must be
   on `main`. (If you're reading this on `main`, it already is.)
2. **Add your Gemini key.** In the repo: **Settings → Secrets and variables →
   Actions → New repository secret**, name it `GEMINI_API_KEY`, paste your
   [Google AI Studio](https://aistudio.google.com/apikey) key, save.
3. **(Optional) Drop in your own art + music.** Add Pip cutouts to
   `public/pip/*.png` (and flip `USE_PNG_CUTOUTS` in `src/components/Pip.tsx`),
   and/or a background loop at `public/audio/lofi_loop.mp3`. The loop is mixed
   under the voiceover at 12% automatically; if it's absent, nothing breaks.
4. **Let it run, or trigger it now.** The **Daily auto reel** workflow runs on a
   daily cron (09:00 EST), or open the **Actions** tab → **Daily auto reel** →
   **Run workflow** (optionally type a `topic` to override the backlog).

### Get the finished reel on your iPhone

1. Open the **Actions** tab in the GitHub app or Safari.
2. Tap the latest **Daily auto reel** run.
3. Under **Artifacts**, tap **pip-reel-&lt;slug&gt;** to download the zip. It
   contains the `.mp4` and a `.post.md` with the cover title, caption, 5
   hashtags, and sources.
4. Save the video to your Camera Roll and paste the caption into your reel.

### Build one locally

```bash
export GEMINI_API_KEY=...            # your key
npm run auto:episode                 # next queued backlog idea
npm run auto:episode -- --topic "Bananas are berries"   # or a specific topic
python3 scripts/generate_audio.py <slug>   # real voiceover + synced captions
npx remotion render <CompositionId> out/<slug>.mp4
```

`scripts/auto_episode.mjs` writes `episodes/<slug>.json`, `out/<slug>.post.md`,
registers the composition in `src/episodes.ts`, and marks the backlog idea done.

`generate_audio.py` is hardened against flaky voice servers: it retries edge-tts
up to 3 times per voice with backoff and falls back across voices
(`en-US-AndrewNeural` → `en-US-GuyNeural` → `en-US-BrianNeural`). If edge-tts is
unreachable from the runner, it falls back to **gTTS**, then **Gemini TTS**
(using `GEMINI_API_KEY`), estimating word timings evenly across the narration
(measured by `ffprobe`). If no engine is available at all, it keeps the silent
placeholder audio so renders still work — it never crashes CI.

> The sample ships with **silent placeholder audio** so it renders with no
> missing-file errors. Replace `public/audio/*.mp3` with your real voiceover
> and music (see `public/README.md`).

## Project layout

```
episodes/                      One JSON config per episode:
  gps-relativity.json            "GPS & Relativity" (~30s)
  honey-never-spoils.json        "Honey Never Spoils" (~26s)
  octopus-hearts.json            "An Octopus Has Three Hearts" (~28s)
public/audio/                  Voiceover + music (silent placeholders included;
                               drop in lofi_loop.mp3 for optional bed music)
public/pip/                    Optional Pip cutout PNGs (inline SVG used by default)
public/props/                  Optional prop PNGs (inline SVG used by default)
backlog.json                   Idea queue (idea / category / status)
src/
  index.ts                     registerRoot entry point
  Root.tsx                     Registers one composition per episode
  episodes.ts                  Episode registry (imports + validates all JSONs)
  Episode.tsx                  Top-level composition, stitches all layers
  schema.ts                    Zod schema + types for an episode config
  theme.ts                     Colour palette, dimensions, shadows
  fonts.ts                     Self-hosted Nunito via @remotion/google-fonts
  generated/assets.ts          Auto-generated: which drop-in assets exist
  components/                  Background, ScallopBand, HookSticker, Pip,
                               PropCard, Captions, PaperGrain
  assets/                      Inline-SVG Pip poses and prop cards
scripts/make-silent-mp3.mjs    Generates placeholder audio for every episode
scripts/generate_audio.py      Voiceover + word-level captions (edge-tts, with
                               gTTS / Gemini TTS fallbacks + retries)
scripts/auto_episode.mjs       Gemini: next idea -> episode JSON + post.md
scripts/scan-assets.mjs        Records optional drop-in assets (prebuild hook)
scripts/render-all.mjs         Renders every episode to out/
.github/workflows/render.yml           CI: type-check + render all episodes
.github/workflows/daily-auto-reel.yml  Daily: generate + voice + render one reel
```

## Episode config format

`episodes/gps-relativity.json`:

```jsonc
{
  "hookTitle": "Your GPS Only Works Because of Einstein",
  "audioPath": "audio/gps-relativity-vo.mp3",   // relative to public/
  "musicPath": "audio/bed-music.mp3",            // optional, played at 12%
  "durationSeconds": 30,
  "scenes": [
    { "start": 0, "end": 5, "pose": "waving", "stickerText": "Einstein Was Right", "bgColors": ["#3D214A", "#5A3568"] },
    { "start": 5, "end": 11, "pose": "pointing", "prop": "satellite", "propSide": "right" }
  ],
  "captionBeats": [
    { "start": 0.3, "end": 2.2, "text": "Here's a wild one", "highlightWord": "wild" }
  ]
}
```

- **`scenes[]`** — time ranges (seconds) that pick Pip's `pose`
  (`idle` · `pointing` · `surprised` · `waving`) and an optional `prop`
  (`phone` · `satellite` · `clock` · `qr`) sliding in from `propSide`
  (`left` · `right`). Each scene retriggers Pip's spring entrance.
  - Optional **`stickerText`** — changes the big top die-cut sticker headline
    for that scene (falls back to the episode's `hookTitle`). Great for punchy
    2-3 word beats that change through the video.
  - Optional **`bgColors`** — 2-4 hex colours the wavy background tweens through
    during the clip, so the mood can shift (plum → teal → slate → crimson →
    mustard). Omit both fields to keep the classic static plum look — all
    existing episodes stay valid.
- **`captionBeats[]`** — time ranges with the caption `text` and an optional
  `highlightWord` tinted coral and popped. Beats pop in on a navy cardstock
  strip over the mustard band with a spring bounce. `generate_audio.py` rewrites
  these automatically from real speech timings when it runs.

### Make a new episode (by hand)

1. Copy an existing config, e.g. `episodes/gps-relativity.json`, to
   `episodes/<my-episode>.json` and edit the content.
2. Register it in `src/episodes.ts`: import the JSON and add a row with a
   PascalCase composition `id` (e.g. file `my-episode.json` → id `MyEpisode`)
   and an `outFile`. `render:all` derives ids from filenames, so keep them
   consistent (kebab-case file ↔ PascalCase id).
3. Add your voiceover/music to `public/audio/` and point `audioPath` /
   `musicPath` at them. `npm run audio:placeholder` creates silent stand-ins
   for every episode automatically if you don't have audio yet.

The config is validated with Zod when the registry loads, so a malformed field
produces a clear error in Studio rather than a deep runtime crash.
(Or let the auto factory above do steps 1-3 for you.)

## Rendering in CI (GitHub Actions)

Two workflows:

- **`render.yml`** — type-checks and renders **every** episode on each push to
  `main` that touches the template, and on manual dispatch. MP4s upload as the
  `reels` artifact.
- **`daily-auto-reel.yml`** — the daily factory (see the setup section above):
  generates one new episode, voices it with edge-tts, renders just that reel,
  uploads `pip-reel-<slug>` (MP4 + caption), and commits the new episode +
  backlog back to `main` with `[skip ci]`.

Both install the headless-Chrome system libraries Remotion needs on the Ubuntu
runner. No `package-lock.json` is committed, so they use `npm install`.

## Design tokens

Deep plum `#3D214A`→`#5A3568`, coral `#E8654C`, mustard `#E8B931`,
slate `#47617E`, cream `#F7F0E1`, olive `#6B7C4B`, navy `#1A1B33`.
All defined in `src/theme.ts`.

## Using your own art

Pip and the props are drawn as inline SVG so the template works with zero
external art. To use real cutouts, add PNGs under `public/pip/` and
`public/props/` and flip the `USE_PNG_CUTOUTS` / `USE_PNG_PROPS` flags in
`src/components/Pip.tsx` and `src/components/PropCard.tsx`. See
`public/README.md` for the exact filenames.
