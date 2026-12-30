import React from "react";
import {
  AbsoluteFill,
  Audio,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { Episode as EpisodeData } from "./schema";
import { Background } from "./components/Background";
import { ScallopBand } from "./components/ScallopBand";
import { HookSticker } from "./components/HookSticker";
import { Pip } from "./components/Pip";
import { PropCard } from "./components/PropCard";
import { Captions } from "./components/Captions";
import { LOFI_LOOP_PATH } from "./generated/assets";

/**
 * The full reel: layered papercut background, scalloped mustard band, hook
 * sticker, Pip performing per-scene poses, optional cutaway props, synced
 * captions, voiceover, and optional background music at 12% volume.
 *
 * `fonts.ts` runs loadFont at import time so the typeface is ready to render.
 */
export const Episode: React.FC<EpisodeData> = ({
  hookTitle,
  audioPath,
  musicPath,
  scenes,
  captionBeats,
}) => {
  const { fps } = useVideoConfig();
  const globalFrame = useCurrentFrame();
  const time = globalFrame / fps;

  // Which scene are we in right now? Drives the optional per-scene background
  // colour ramp and the optional per-scene sticker headline.
  const activeScene = scenes.find((s) => time >= s.start && time < s.end);

  // Per-scene background colours (falls back to the plum default when unset).
  const bgColors = activeScene?.bgColors;

  // Per-scene sticker text (falls back to the static episode hook). Re-pop the
  // sticker spring from the scene's start whenever the headline changes.
  const stickerTitle = activeScene?.stickerText ?? hookTitle;
  const stickerPopFrame = activeScene?.stickerText
    ? Math.round(activeScene.start * fps)
    : 0;

  // Background music: explicit episode music wins; otherwise fall back to the
  // optional drop-in lofi loop (null when the file isn't present).
  const bedMusic = musicPath ?? LOFI_LOOP_PATH ?? undefined;

  return (
    <AbsoluteFill style={{ backgroundColor: "#3D214A" }}>
      {/* Audio layers: voiceover, then optional bed music under it at 12%.
          Music source priority: the episode's explicit `musicPath`, else the
          drop-in public/audio/lofi_loop.mp3 if it exists. Nothing is rendered
          when neither is present, so a missing loop is skipped cleanly. */}
      {audioPath ? <Audio src={resolveSrc(audioPath)} /> : null}
      {bedMusic ? <Audio src={resolveSrc(bedMusic)} volume={0.12} /> : null}

      {/* Static collage layers */}
      <Background colors={bgColors} />
      <ScallopBand />
      <HookSticker title={stickerTitle} popFromFrame={stickerPopFrame} />

      {/* Per-scene Pip pose + optional prop, each on its own timed Sequence. */}
      {scenes.map((scene, i) => {
        const from = Math.round(scene.start * fps);
        const durationInFrames = Math.max(
          1,
          Math.round((scene.end - scene.start) * fps),
        );
        return (
          <Sequence
            key={i}
            from={from}
            durationInFrames={durationInFrames}
            name={`Scene ${i + 1} · ${scene.pose}`}
          >
            <SceneContent
              scene={scene}
              durationInFrames={durationInFrames}
              globalFrame={globalFrame}
            />
          </Sequence>
        );
      })}

      {/* Captions ride on top of everything, driven by absolute timestamps. */}
      <Captions beats={captionBeats} />
    </AbsoluteFill>
  );
};

/**
 * Renders Pip and any prop for a single scene. Uses a nested component so the
 * local frame (0 at scene start) retriggers entrance springs on each cut.
 */
const SceneContent: React.FC<{
  scene: EpisodeData["scenes"][number];
  durationInFrames: number;
  globalFrame: number;
}> = ({ scene, durationInFrames, globalFrame }) => {
  // Inside a Sequence, useCurrentFrame() is already local to the sequence,
  // so this frame is 0 at the scene's start and drives the entrance springs.
  // The absolute frame is threaded in as `globalFrame` for continuous motion.
  const localFrame = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Pip pose={scene.pose} localFrame={localFrame} globalFrame={globalFrame} />
      {scene.prop ? (
        <PropCard
          prop={scene.prop}
          side={scene.propSide}
          localFrame={localFrame}
          sceneDurationInFrames={durationInFrames}
        />
      ) : null}
    </AbsoluteFill>
  );
};

/**
 * Resolve an audio path. Absolute URLs pass through; otherwise it is treated
 * as a file in `public/`.
 */
function resolveSrc(path: string): string {
  if (/^https?:\/\//.test(path)) {
    return path;
  }
  return staticFile(path);
}
