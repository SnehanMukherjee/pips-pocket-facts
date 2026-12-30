import React from "react";
import {
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { COLORS, PAPER_SHADOW } from "../theme";
import { fontFamily } from "../fonts";

/**
 * Bold rounded hook headline inside a slightly tilted thick white die-cut
 * sticker border. Springs in at the start of the episode.
 */
export const HookSticker: React.FC<{ title: string }> = ({ title }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Spring the sticker in with a little overshoot, then hold.
  const enter = spring({
    frame,
    fps,
    config: { damping: 11, mass: 0.7, stiffness: 120 },
  });
  const scale = interpolate(enter, [0, 1], [0.5, 1]);
  const opacity = interpolate(enter, [0, 1], [0, 1]);

  // Gentle idle breathing so it never feels static.
  const breathe = Math.sin((frame / fps) * 1.4) * 0.4;

  return (
    <div
      style={{
        position: "absolute",
        top: 150,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        opacity,
      }}
    >
      <div
        style={{
          transform: `rotate(${-3 + breathe}deg) scale(${scale})`,
          transformOrigin: "center",
          backgroundColor: COLORS.white,
          borderRadius: 44,
          padding: "26px 46px",
          maxWidth: 880,
          boxShadow: "inset 0 0 0 10px rgba(255,255,255,1)",
          filter: PAPER_SHADOW,
          // Thick white die-cut outline around the sticker.
          border: `14px solid ${COLORS.white}`,
        }}
      >
        <h1
          style={{
            margin: 0,
            fontFamily,
            fontWeight: 800,
            fontSize: 86,
            lineHeight: 1.02,
            textAlign: "center",
            color: COLORS.coral,
            letterSpacing: -1,
            textShadow: `3px 3px 0 ${COLORS.mustard}`,
          }}
        >
          {title}
        </h1>
      </div>
    </div>
  );
};
