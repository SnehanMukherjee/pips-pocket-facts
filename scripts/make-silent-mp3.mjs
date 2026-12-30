// Generates a valid silent MP3 of a given length by repeating a single
// MPEG-1 Layer III frame of silence. Used only to ship placeholder audio so
// the sample episode renders out of the box. Replace the files in
// `public/audio/` with your real voiceover and music.
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

// One MPEG-1 Layer III frame: 44.1 kHz, 128 kbps, mono. Frame size = 417 bytes
// for this bitrate/sample-rate (144 * 128000 / 44100 = 417.9 -> 417, no pad).
// Header bytes: FF FB 90 64  (MPEG1 L3, 128k, 44.1k, no CRC, mono).
const FRAME_SIZE = 417;
const SAMPLES_PER_FRAME = 1152;
const SAMPLE_RATE = 44100;
const FRAME_DURATION = SAMPLES_PER_FRAME / SAMPLE_RATE; // ~0.026 s

function silentFrame() {
  const f = Buffer.alloc(FRAME_SIZE, 0x00);
  f[0] = 0xff;
  f[1] = 0xfb;
  f[2] = 0x90;
  f[3] = 0x64;
  return f;
}

function makeSilentMp3(seconds, outPath) {
  const frameCount = Math.ceil(seconds / FRAME_DURATION);
  const frame = silentFrame();
  const buf = Buffer.concat(Array.from({ length: frameCount }, () => frame));
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, buf);
  console.log(`wrote ${outPath} (${seconds}s, ${buf.length} bytes)`);
}

// Derive the audio files to generate from every episode JSON, so adding an
// episode automatically gets a matching silent placeholder.
import { readFileSync, readdirSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const episodesDir = `${root}episodes`;
const publicDir = `${root}public`;

const needed = new Map(); // audioPath -> seconds (longest wins)
for (const file of readdirSync(episodesDir).filter((f) => f.endsWith(".json"))) {
  const cfg = JSON.parse(readFileSync(`${episodesDir}/${file}`, "utf8"));
  const pad = Math.ceil(cfg.durationSeconds) + 1;
  for (const p of [cfg.audioPath, cfg.musicPath].filter(Boolean)) {
    needed.set(p, Math.max(needed.get(p) ?? 0, pad));
  }
}

for (const [relPath, seconds] of needed) {
  makeSilentMp3(seconds, `${publicDir}/${relPath}`);
}
