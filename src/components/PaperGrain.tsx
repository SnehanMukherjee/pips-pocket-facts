import React from "react";
import { AbsoluteFill } from "remotion";

/**
 * Subtle paper-grain texture generated with an SVG fractal-noise filter.
 * Rendered as a very low-opacity overlay so layers read as tactile cardstock
 * rather than flat vector fills. `id` keeps filter ids unique per instance.
 */
export const PaperGrain: React.FC<{
  id?: string;
  opacity?: number;
}> = ({ id = "paper-grain", opacity = 0.09 }) => {
  return (
    <AbsoluteFill style={{ opacity, mixBlendMode: "multiply" }}>
      <svg width="100%" height="100%" preserveAspectRatio="none">
        <filter id={id}>
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.9"
            numOctaves={2}
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#${id})`} />
      </svg>
    </AbsoluteFill>
  );
};
