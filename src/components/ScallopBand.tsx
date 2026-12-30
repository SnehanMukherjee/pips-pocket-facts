import React from "react";
import { VIDEO } from "../theme";
import { COLORS } from "../theme";
import { PaperGrain } from "./PaperGrain";

/**
 * Bold scalloped mustard cardstock band across the bottom third of the frame.
 * The scalloped top edge is drawn as a single SVG path with a soft top shadow,
 * so captions can sit on top of it.
 */
export const ScallopBand: React.FC<{ topY?: number }> = ({
  topY = VIDEO.height * (2 / 3),
}) => {
  const w = VIDEO.width;
  const h = VIDEO.height;
  const scallopRadius = 55;
  const count = Math.ceil(w / (scallopRadius * 2)) + 1;

  // Build the scalloped top edge as a run of semicircular bumps.
  let d = `M 0 ${topY}`;
  for (let i = 0; i < count; i++) {
    const x = i * scallopRadius * 2;
    d += ` A ${scallopRadius} ${scallopRadius} 0 0 1 ${x + scallopRadius * 2} ${topY}`;
  }
  d += ` L ${w} ${h} L 0 ${h} Z`;

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      style={{ position: "absolute", inset: 0 }}
    >
      <defs>
        <filter id="scallop-shadow" x="-20%" y="-40%" width="140%" height="180%">
          <feDropShadow
            dx="0"
            dy="-8"
            stdDeviation="12"
            floodColor="#140618"
            floodOpacity="0.4"
          />
        </filter>
        <clipPath id="scallop-clip">
          <path d={d} />
        </clipPath>
      </defs>
      <path d={d} fill={COLORS.mustard} filter="url(#scallop-shadow)" />
      {/* Grain clipped to the band only. */}
      <g clipPath="url(#scallop-clip)">
        <foreignObject x={0} y={0} width={w} height={h}>
          <PaperGrain id="band-grain" opacity={0.12} />
        </foreignObject>
      </g>
    </svg>
  );
};
