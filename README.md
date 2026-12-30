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

> The sample ships with **silent placeholder audio** so it renders with no
> missing-file errors. Replace `public/audio/*.mp3` with your real voiceover
> and music (see `public/README.md`).

## Project layout

```
episodes/                      One JSON config per episode:
  gps-relativity.json            "GPS & Relativity" (~30s)
  honey-never-spoils.json        "Honey Never Spoils" (~26s)
  octopus-hearts.json            "An Octopus Has Three Hearts" (~28s)
public/audio/                  Voiceover + music (silent placeholders included)
public/pip/                    Optional Pip cutout PNGs (inline SVG used by default)
public/props/                  Optional prop PNGs (inline SVG used by default)
src/
  index.ts                     registerRoot entry point
  Root.tsx                     Registers one composition per episode
  episodes.ts                  Episode registry (imports + validates all JSONs)
  Episode.tsx                  Top-level composition, stitches all layers
  schema.ts                    Zod schema + types for an episode config
  theme.ts                     Colour palette, dimensions, shadows
  fonts.ts                     Self-hosted Nunito via @remotion/google-fonts
  components/                  Background, ScallopBand, HookSticker, Pip,
                               PropCard, Captions, PaperGrain
  assets/                      Inline-SVG Pip poses and prop cards
scripts/make-silent-mp3.mjs    Generates placeholder audio for every episode
scripts/render-all.mjs         Renders every episode to out/
.github/workflows/render.yml   CI: type-check + render all episodes on push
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
    { "start": 0, "end": 5, "pose": "waving" },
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
- **`captionBeats[]`** — time ranges with the caption `text` and an optional
  `highlightWord` tinted coral and popped. Beats pop in on a navy cardstock
  strip over the mustard band with a spring bounce.

### Make a new episode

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

## Rendering in CI (GitHub Actions)

`.github/workflows/render.yml` type-checks and renders **every** episode on
each push to `main` that touches the template, and on manual dispatch from the
**Actions** tab. The rendered MP4s are uploaded as a build artifact named
`reels` (download them from the run's summary page). The workflow installs the
headless-Chrome system libraries Remotion needs on the Ubuntu runner.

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
