#!/usr/bin/env node
/**
 * Auto-build the next reel episode with the Gemini API.
 *
 * - Picks the next `queued` idea from backlog.json (or a --topic "..." override).
 * - Calls Gemini with a strict JSON schema matching src/schema.ts and the
 *   Pip's Pocket Facts house style (3-4 scenes, 30-40s, punchy 2-3 word
 *   changing stickers, a witty "send this to a friend who..." CTA on the last
 *   scene, a highlightWord on every caption beat).
 * - Saves episodes/<slug>.json (validated), writes out/<slug>.post.md
 *   (cover title, post caption, 5 hashtags, sources), registers the episode in
 *   src/episodes.ts, and marks the backlog entry done.
 *
 * Env: GEMINI_API_KEY (required). Optional GEMINI_MODEL (default below).
 *
 * Usage:
 *   node scripts/auto_episode.mjs
 *   node scripts/auto_episode.mjs --topic "Bananas are berries but strawberries aren't"
 *
 * On success it prints a line `SLUG=<slug>` so CI can capture the new slug.
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const EPISODES_DIR = join(ROOT, "episodes");
const OUT_DIR = join(ROOT, "out");
const BACKLOG = join(ROOT, "backlog.json");

const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const POSES = ["idle", "pointing", "surprised", "waving"];
const PROPS = ["phone", "satellite", "clock", "qr"];
const SIDES = ["left", "right"];

// ---- CLI args -------------------------------------------------------------

function getArg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 && i + 1 < process.argv.length ? process.argv[i + 1] : null;
}

// ---- helpers --------------------------------------------------------------

function slugify(s) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function toCompositionId(slug) {
  return slug
    .split("-")
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join("");
}

function readJSON(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

// ---- Gemini structured-output schema (mirrors src/schema.ts) --------------

const responseSchema = {
  type: "object",
  properties: {
    hookTitle: { type: "string" },
    durationSeconds: { type: "number" },
    coverTitle: { type: "string" },
    postCaption: { type: "string" },
    hashtags: { type: "array", items: { type: "string" } },
    sources: { type: "array", items: { type: "string" } },
    scenes: {
      type: "array",
      items: {
        type: "object",
        properties: {
          start: { type: "number" },
          end: { type: "number" },
          pose: { type: "string", enum: POSES },
          prop: { type: "string", enum: PROPS },
          propSide: { type: "string", enum: SIDES },
          stickerText: { type: "string" },
          bgColors: { type: "array", items: { type: "string" } },
        },
        required: ["start", "end", "pose", "stickerText"],
      },
    },
    captionBeats: {
      type: "array",
      items: {
        type: "object",
        properties: {
          start: { type: "number" },
          end: { type: "number" },
          text: { type: "string" },
          highlightWord: { type: "string" },
        },
        required: ["start", "end", "text", "highlightWord"],
      },
    },
  },
  required: [
    "hookTitle",
    "durationSeconds",
    "coverTitle",
    "postCaption",
    "hashtags",
    "sources",
    "scenes",
    "captionBeats",
  ],
};

function buildPrompt(topic) {
  return `You are the scriptwriter for "Pip's Pocket Facts", a vertical short-form
fun-fact reel channel hosted by a cheerful papercut character named Pip.

Write ONE episode about this fact/topic:
"${topic}"

House style — follow exactly:
- Total length: 30 to 40 seconds (set durationSeconds in that range).
- 3 to 4 scenes. Each scene needs: start/end seconds (contiguous, covering the
  whole duration), a "pose" (one of ${POSES.join(", ")}), and a punchy 2-3 word
  "stickerText" that CHANGES every scene (big top sticker headline).
- Optionally give a scene a "prop" (one of ${PROPS.join(", ")}) with a "propSide"
  (${SIDES.join(" or ")}) when it illustrates the point.
- Optionally give a scene "bgColors": an array of 2-4 hex colors that shift the
  mood (e.g. deep plum "#3D214A" -> emerald teal -> slate blue -> crimson ->
  mustard). Use tasteful, saturated colors.
- captionBeats: short spoken phrases (2-4 words each) that together narrate the
  fact. Each beat MUST have start/end seconds (in order, within the duration)
  and a "highlightWord" that is an exact word present in that beat's text.
- The FINAL scene's narration (last caption beats) must be a witty call to
  action in the form "send this to a friend who ..." tailored to the topic.
- hookTitle: the scroll-stopping opening headline (can be longer than stickers).
- coverTitle: a punchy cover/thumbnail title.
- postCaption: 1-2 sentence social caption with personality.
- hashtags: exactly 5, each starting with #.
- sources: 1-3 short source hints (publication or type), as plain strings.

Keep it accurate, surprising, and tight. Return ONLY the structured JSON.`;
}

async function callGemini(apiKey, topic) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${apiKey}`;
  const body = {
    contents: [{ role: "user", parts: [{ text: buildPrompt(topic) }] }],
    generationConfig: {
      temperature: 0.9,
      responseMimeType: "application/json",
      responseSchema,
    },
  };
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Gemini API ${res.status}: ${text.slice(0, 500)}`);
  }
  const data = await res.json();
  const part = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!part) {
    throw new Error("Gemini returned no content: " + JSON.stringify(data).slice(0, 500));
  }
  return JSON.parse(part);
}

// ---- validation / normalisation (defensive, mirrors schema.ts) ------------

function normalizeEpisode(gen) {
  const errors = [];
  const clampNum = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);

  const durationSeconds = Math.min(40, Math.max(20, clampNum(gen.durationSeconds, 32)));

  const scenes = (gen.scenes || []).map((s, i) => {
    const scene = {
      start: clampNum(s.start, 0),
      end: clampNum(s.end, durationSeconds),
      pose: POSES.includes(s.pose) ? s.pose : "idle",
    };
    if (PROPS.includes(s.prop)) scene.prop = s.prop;
    if (SIDES.includes(s.propSide)) scene.propSide = s.propSide;
    if (typeof s.stickerText === "string" && s.stickerText.trim())
      scene.stickerText = s.stickerText.trim();
    else errors.push(`scene ${i} missing stickerText`);
    if (Array.isArray(s.bgColors) && s.bgColors.length)
      scene.bgColors = s.bgColors.filter((c) => typeof c === "string");
    return scene;
  });
  if (scenes.length < 3 || scenes.length > 4)
    errors.push(`expected 3-4 scenes, got ${scenes.length}`);
  if (scenes.length) scenes[scenes.length - 1].end = durationSeconds;

  const captionBeats = (gen.captionBeats || []).map((b, i) => {
    const text = String(b.text || "").trim();
    const beat = {
      start: clampNum(b.start, 0),
      end: clampNum(b.end, durationSeconds),
      text,
    };
    const words = text
      .split(/\s+/)
      .map((w) => w.replace(/^[.,!?;:"']+/, "").replace(/[.,!?;:"']+$/, ""));
    let hl = typeof b.highlightWord === "string" ? b.highlightWord.trim() : "";
    const hlBare = hl.replace(/^[.,!?;:"']+/, "").replace(/[.,!?;:"']+$/, "");
    if (!hl || !words.some((w) => w.toLowerCase() === hlBare.toLowerCase())) {
      // Fall back to the longest word so a highlight always exists & matches.
      hl = words.slice().sort((a, b2) => b2.length - a.length)[0] || text;
    }
    if (hl) beat.highlightWord = hl;
    if (!text) errors.push(`beat ${i} empty text`);
    return beat;
  });
  if (!captionBeats.length) errors.push("no captionBeats");

  const episode = {
    hookTitle: String(gen.hookTitle || "").trim() || "Did You Know?",
    audioPath: "", // set after slug is known
    durationSeconds: Math.round(durationSeconds * 100) / 100,
    scenes,
    captionBeats,
  };
  return { episode, errors, meta: gen };
}

function buildPostMarkdown(slug, meta, episode) {
  const tags = (meta.hashtags || [])
    .map((t) => (t.startsWith("#") ? t : `#${t}`))
    .slice(0, 5)
    .join(" ");
  const sources = (meta.sources || []).map((s) => `- ${s}`).join("\n") || "- (add sources)";
  return `# ${meta.coverTitle || episode.hookTitle}

**Slug:** \`${slug}\`
**Length:** ~${Math.round(episode.durationSeconds)}s

## Cover title
${meta.coverTitle || episode.hookTitle}

## Post caption
${meta.postCaption || ""}

## Hashtags
${tags}

## Sources
${sources}

---
_Generated by scripts/auto_episode.mjs. Render: \`npx remotion render ${toCompositionId(
    slug,
  )} out/${slug}.mp4\`_
`;
}

// ---- episodes.ts registration --------------------------------------------

function registerInRegistry(slug) {
  const file = join(ROOT, "src", "episodes.ts");
  let src = readFileSync(file, "utf8");
  const id = toCompositionId(slug);
  if (src.includes(`id: "${id}"`)) {
    return; // already registered
  }
  const importLine = `import ${camel(slug)} from "../episodes/${slug}.json";`;
  // Add the import after the last existing episode import.
  src = src.replace(
    /(import .+ from "\.\.\/episodes\/.+\.json";\n)(?![\s\S]*import .+ from "\.\.\/episodes)/,
    `$1${importLine}\n`,
  );
  const entry = `  {
    id: "${id}",
    outFile: "${slug}.mp4",
    data: episodeSchema.parse(${camel(slug)}),
  },
`;
  // Insert the entry before the closing of the EPISODES array.
  src = src.replace(/\n\];\n*$/, `\n${entry}];\n`);
  writeFileSync(file, src);
}

function camel(slug) {
  const id = toCompositionId(slug);
  return id.charAt(0).toLowerCase() + id.slice(1);
}

// ---- main -----------------------------------------------------------------

async function main() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("GEMINI_API_KEY is not set. Add it as a repo secret or env var.");
    process.exit(1);
  }

  const topicArg = getArg("topic");
  const backlog = readJSON(BACKLOG);
  let backlogEntry = null;
  let topic = topicArg;

  if (!topic) {
    backlogEntry = backlog.ideas.find((i) => i.status === "queued");
    if (!backlogEntry) {
      console.error("No queued ideas left in backlog.json (use --topic to override).");
      process.exit(1);
    }
    topic = backlogEntry.idea;
  }

  console.log(`Topic: ${topic}`);
  const gen = await callGemini(apiKey, topic);
  const { episode, errors } = normalizeEpisode(gen);
  if (errors.length) {
    console.warn("Normalization notes:\n  " + errors.join("\n  "));
  }

  const slug = slugify(gen.coverTitle || topic);
  if (!slug) {
    console.error("Could not derive a slug from the topic.");
    process.exit(1);
  }
  episode.audioPath = `audio/${slug}-vo.mp3`;

  // Write episode JSON.
  mkdirSync(EPISODES_DIR, { recursive: true });
  const episodePath = join(EPISODES_DIR, `${slug}.json`);
  writeFileSync(episodePath, JSON.stringify(episode, null, 2) + "\n");
  console.log(`Wrote ${episodePath}`);

  // Write the ready-to-post markdown.
  mkdirSync(OUT_DIR, { recursive: true });
  const postPath = join(OUT_DIR, `${slug}.post.md`);
  writeFileSync(postPath, buildPostMarkdown(slug, gen, episode));
  console.log(`Wrote ${postPath}`);

  // Register in the Remotion composition registry.
  registerInRegistry(slug);
  console.log(`Registered composition ${toCompositionId(slug)} in src/episodes.ts`);

  // Mark backlog entry done (only when it came from the backlog).
  if (backlogEntry) {
    backlogEntry.status = "done";
    writeFileSync(BACKLOG, JSON.stringify(backlog, null, 2) + "\n");
    console.log(`Marked backlog idea done: ${backlogEntry.idea}`);
  } else if (topicArg) {
    // Record ad-hoc topics so the backlog reflects what was built.
    backlog.ideas.push({ idea: topic, category: "adhoc", status: "done" });
    writeFileSync(BACKLOG, JSON.stringify(backlog, null, 2) + "\n");
  }

  // Emit the slug for CI to consume.
  console.log(`SLUG=${slug}`);
}

main().catch((err) => {
  console.error(err.stack || String(err));
  process.exit(1);
});
