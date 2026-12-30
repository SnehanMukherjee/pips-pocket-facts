# Static assets (`public/`)

Everything here is served by Remotion via `staticFile()`.

## Audio (`public/audio/`)

- `gps-relativity-vo.mp3` — the voiceover referenced by `episodes/gps-relativity.json`.
- `bed-music.mp3` — optional background music, played at 12% volume.

The files shipped here are **silent placeholders** so the sample renders with
no missing-file errors. Replace them with your real audio (keep the names, or
point `audioPath` / `musicPath` in your episode JSON at new files). Regenerate
the silent placeholders any time with `npm run audio:placeholder`.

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
