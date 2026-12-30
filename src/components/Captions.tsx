import React from "react";
import {
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { COLORS, PAPER_SHADOW, VIDEO } from "../theme";
import { fontFamily } from "../fonts";
import type { CaptionBeat } from "../schema";

/**
 * Renders the active caption beat as a slightly tilted dark-navy cardstock
 * strip over the mustard band. Each beat springs in with a subtle bounce,
 * synced to its start/end timestamps. An optional highlight word is tinted
 * coral and given an extra pop.
 */
export const Captions: React.FC<{ beats: CaptionBeat[] }> = ({ beats }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const time = frame / fps;

  const active = beats.find((b) => time >= b.start && time < b.end);
  if (!active) {
    return null;
  }

  const localFrame = frame - Math.round(active.start * fps);

  // Spring pop-in with overshoot.
  const enter = spring({
    frame: localFrame,
    fps,
    config: { damping: 10, mass: 0.6, stiffness: 160 },
  });
  const scale = interpolate(enter, [0, 1], [0.7, 1]);
  const opacity = interpolate(enter, [0, 0.5], [0, 1], {
    extrapolateRight: "clamp",
  });

  // Alternate the tilt direction per beat for a hand-placed feel.
  const beatIndex = beats.indexOf(active);
  const tilt = beatIndex % 2 === 0 ? -2.5 : 2.5;

  return (
    <div
      style={{
        position: "absolute",
        bottom: 170,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        opacity,
      }}
    >
      <div
        style={{
          transform: `rotate(${tilt}deg) scale(${scale})`,
          transformOrigin: "center",
          backgroundColor: COLORS.navy,
          borderRadius: 22,
          padding: "20px 38px",
          maxWidth: VIDEO.width - 160,
          filter: PAPER_SHADOW,
        }}
      >
        <p
          style={{
            margin: 0,
            fontFamily,
            fontWeight: 800,
            fontSize: 64,
            lineHeight: 1.05,
            textAlign: "center",
            color: COLORS.white,
            letterSpacing: -0.5,
          }}
        >
          {renderWords(active, localFrame, fps)}
        </p>
      </div>
    </div>
  );
};

/** Split the beat text into words, tinting + popping the highlight word. */
function renderWords(beat: CaptionBeat, localFrame: number, fps: number) {
  const words = beat.text.split(/\s+/);
  const highlight = beat.highlightWord?.toLowerCase();

  // The highlight word pulses shortly after the beat appears.
  const pulse = spring({
    frame: localFrame - Math.round(0.12 * fps),
    fps,
    config: { damping: 8, mass: 0.4, stiffness: 180 },
  });
  const pulseScale = interpolate(pulse, [0, 1], [1, 1.14]);

  return words.map((word, i) => {
    // Strip only leading/trailing punctuation so internal separators survive
    // (e.g. "20,000" or "GPS,"). Keeps number highlights matchable.
    const bare = word
      .replace(/^[.,!?;:"']+/, "")
      .replace(/[.,!?;:"']+$/, "")
      .toLowerCase();
    const isHighlight = highlight !== undefined && bare === highlight;
    return (
      <span
        key={i}
        style={{
          display: "inline-block",
          color: isHighlight ? COLORS.coral : COLORS.white,
          transform: isHighlight ? `scale(${pulseScale})` : undefined,
          margin: "0 0.16em",
        }}
      >
        {word}
      </span>
    );
  });
}
