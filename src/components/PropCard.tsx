import React from "react";
import {
  Img,
  interpolate,
  spring,
  staticFile,
  useVideoConfig,
} from "remotion";
import { COLORS, PAPER_SHADOW } from "../theme";
import type { PropName } from "../schema";
import { PROP_SVG } from "../assets/Props";

/** Set true and add `public/props/<name>.png` to use your own prop art. */
const USE_PNG_PROPS = false;

/**
 * Optional cutaway prop that slides in with crisp spring physics from the left
 * or right, sits as a cream cardstock card with a paper shadow, then eases out
 * near the end of its scene.
 */
export const PropCard: React.FC<{
  prop: PropName;
  side: "left" | "right";
  /** Local scene frame (0 = scene start). */
  localFrame: number;
  /** Scene length in frames, so the card can exit before the cut. */
  sceneDurationInFrames: number;
}> = ({ prop, side, localFrame, sceneDurationInFrames }) => {
  const { fps } = useVideoConfig();

  const dir = side === "left" ? -1 : 1;
  const offscreen = dir * 720;

  // Spring in.
  const enter = spring({
    frame: localFrame,
    fps,
    config: { damping: 14, mass: 0.9, stiffness: 140 },
  });

  // Ease out over the last 10 frames of the scene.
  const exitStart = sceneDurationInFrames - 12;
  const exit = spring({
    frame: localFrame - exitStart,
    fps,
    config: { damping: 18, mass: 0.6, stiffness: 150 },
  });

  const enterX = interpolate(enter, [0, 1], [offscreen, 0]);
  const exitX = interpolate(exit, [0, 1], [0, offscreen]);
  const x = localFrame < exitStart ? enterX : exitX;

  const wobble = Math.sin(localFrame / fps * 1.3) * 2;

  const Placeholder = PROP_SVG[prop];

  return (
    <div
      style={{
        position: "absolute",
        top: 620,
        [side]: 70,
        transform: `translateX(${x}px) rotate(${side === "left" ? -4 : 4}deg) rotate(${wobble}deg)`,
      }}
    >
      <div
        style={{
          backgroundColor: COLORS.cream,
          borderRadius: 28,
          padding: 24,
          border: `10px solid ${COLORS.cream}`,
          filter: PAPER_SHADOW,
        }}
      >
        {USE_PNG_PROPS ? (
          <Img src={staticFile(`props/${prop}.png`)} style={{ width: 240 }} />
        ) : (
          <Placeholder />
        )}
      </div>
    </div>
  );
};
