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

  return (
    <AbsoluteFill style={{ backgroundColor: "#3D214A" }}>
      {/* Audio layers */}
      {audioPath ? <Audio src={resolveSrc(audioPath)} /> : null}
      {musicPath ? <Audio src={resolveSrc(musicPath)} volume={0.12} /> : null}

      {/* Static collage layers */}
      <Background />
      <ScallopBand />
      <HookSticker title={hookTitle} />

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
