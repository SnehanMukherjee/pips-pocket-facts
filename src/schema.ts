import { z } from "zod";

/**
 * Episode configuration schema.
 *
 * An episode is driven entirely by data: a hook headline, an audio track,
 * a duration, a list of scenes (which Pip pose / optional prop show when),
 * and word-by-word caption beats synced to the voiceover timestamps.
 */

export const PIP_POSES = ["idle", "pointing", "surprised", "waving"] as const;
export type PipPose = (typeof PIP_POSES)[number];

export const PROP_NAMES = ["phone", "satellite", "clock", "qr"] as const;
export type PropName = (typeof PROP_NAMES)[number];

export const PROP_SIDES = ["left", "right"] as const;

export const sceneSchema = z.object({
  /** When this scene starts, in seconds from the episode start. */
  start: z.number().min(0),
  /** When this scene ends, in seconds. Must be greater than start. */
  end: z.number().min(0),
  /** Which Pip cutout pose to show during the scene. */
  pose: z.enum(PIP_POSES).default("idle"),
  /** Optional cutaway prop that slides in during the scene. */
  prop: z.enum(PROP_NAMES).optional(),
  /** Which side the prop slides in from. */
  propSide: z.enum(PROP_SIDES).default("right"),
  /**
   * Optional background colour ramp for this scene. When present, the wavy
   * background layers tween through these hex colours over the scene instead
   * of the default plum palette, letting the mood shift per beat
   * (e.g. deep plum -> emerald teal -> slate blue -> crimson -> mustard).
   * Omit to keep the original plum look. Backward-compatible.
   */
  bgColors: z.array(z.string()).optional(),
  /**
   * Optional sticker headline for this scene. When present, the top die-cut
   * sticker shows this text during the scene instead of the episode's static
   * `hookTitle`, so the headline can change every beat. Omit to keep the
   * static hook. Backward-compatible.
   */
  stickerText: z.string().optional(),
});

export const captionBeatSchema = z.object({
  /** Caption appears at this time, in seconds. */
  start: z.number().min(0),
  /** Caption disappears at this time, in seconds. */
  end: z.number().min(0),
  /** The caption text for this beat. */
  text: z.string(),
  /**
   * Optional word inside `text` to emphasise (coral tint + scale pop).
   * Matched case-insensitively against whole words.
   */
  highlightWord: z.string().optional(),
});

export const episodeSchema = z.object({
  /** Big sticker hook headline shown near the top of the frame. */
  hookTitle: z.string(),
  /** Path to the voiceover audio, relative to the `public/` folder. */
  audioPath: z.string(),
  /** Optional background music, relative to `public/`. Played at 12% volume. */
  musicPath: z.string().optional(),
  /** Total episode length in seconds. */
  durationSeconds: z.number().min(1),
  /** Ordered list of scenes describing Pip poses and props over time. */
  scenes: z.array(sceneSchema),
  /** Word-by-word (or phrase) captions synced to the voiceover. */
  captionBeats: z.array(captionBeatSchema),
});

export type Scene = z.infer<typeof sceneSchema>;
export type CaptionBeat = z.infer<typeof captionBeatSchema>;
export type Episode = z.infer<typeof episodeSchema>;
