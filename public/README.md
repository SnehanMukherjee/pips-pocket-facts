# Static assets (`public/`)

Everything here is served by Remotion via `staticFile()`.

## Audio (`public/audio/`)

- `<slug>-vo.mp3` — the voiceover for each episode (e.g. `gps-relativity-vo.mp3`).
- `bed-music.mp3` — the explicit bed music referenced by the sample episodes.
- `lofi_loop.mp3` — **optional drop-in** background loop. If present, any episode
  without an explicit `musicPath` plays it under the voiceover at 12% volume.
  If absent, no music is rendered for those episodes (skipped cleanly).

The voiceover/bed files shipped here are **silent placeholders** so the samples
render with no missing-file errors. Replace them with real audio (keep the
names, or point `audioPath` / `musicPath` in your episode JSON at new files).

- Regenerate silent placeholders: `npm run audio:placeholder`.
- Generate **real** voiceovers with word-synced captions (needs `edge-tts`):
  `python3 scripts/generate_audio.py`.

## Pip cutouts (`public/pip/`) — optional

Drop transparent PNG cutouts named after the poses to replace the built-in
inline-SVG Pip:

```
public/pip/idle.png
public/pip/pointing.png
public/pip/surprised.png
public/pip/waving.png
```

Then set `USE_PNG_CUTOUTS = true` in `src/components/Pip.tsx`.

## Prop cards (`public/props/`) — optional

Drop transparent PNG/SVG props to replace the built-in inline-SVG props:

```
public/props/phone.png
public/props/satellite.png
public/props/clock.png
public/props/qr.png
```

Then set `USE_PNG_PROPS = true` in `src/components/PropCard.tsx`.
