import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { COLORS, VIDEO } from "../theme";
import { PaperGrain } from "./PaperGrain";

/** One wavy concentric plum layer as a paper cutout with a soft shadow. */
const WaveLayer: React.FC<{
  index: number;
  total: number;
  drift: number;
}> = ({ index, total, drift }) => {
  // Lerp fill from deep plum (back) to lighter plum (front).
  const t = index / (total - 1);
  const fill = lerpHex(COLORS.plumDark, COLORS.plumLight, t);

  // Each layer sits lower and is wider than the one behind it.
  const baseY = 320 + index * 300;
  const amplitude = 70 - index * 6;

  // Nearer layers parallax a touch more than far ones.
  const parallax = drift * (0.4 + t * 0.9);

  return (
    <svg
      width={VIDEO.width}
      height={VIDEO.height}
      viewBox={`0 0 ${VIDEO.width} ${VIDEO.height}`}
      style={{
        position: "absolute",
        inset: 0,
        transform: `translateY(${parallax}px)`,
        filter:
          "drop-shadow(0 -10px 16px rgba(18, 6, 28, 0.45)) drop-shadow(0 2px 2px rgba(18,6,28,0.3))",
      }}
    >
      <path d={wavyPath(baseY, amplitude, index)} fill={fill} />
    </svg>
  );
};

/**
 * Concentric wavy plum background with paper grain and a slow vertical
 * parallax drift that gives the collage a gentle breathing motion.
 */
export const Background: React.FC = () => {
  const frame = useCurrentFrame();
  const layerCount = 5;

  // Slow sinusoidal drift across the whole clip (~8s period).
  const drift = interpolate(
    Math.sin((frame / (VIDEO.fps * 8)) * Math.PI * 2),
    [-1, 1],
    [-18, 18],
  );

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.plumDark }}>
      {Array.from({ length: layerCount }).map((_, i) => (
        <WaveLayer key={i} index={i} total={layerCount} drift={drift} />
      ))}
      {/* Soft vignette to focus the centre. */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(120% 80% at 50% 38%, rgba(0,0,0,0) 55%, rgba(14,5,22,0.55) 100%)",
        }}
      />
      <PaperGrain id="bg-grain" opacity={0.07} />
    </AbsoluteFill>
  );
};

/** Build a smooth wavy top edge filled down to the bottom of the frame. */
function wavyPath(baseY: number, amplitude: number, seed: number): string {
  const w = VIDEO.width;
  const h = VIDEO.height;
  const segments = 4;
  const step = w / segments;
  // Offset the phase per layer so crests don't stack identically.
  const phase = (seed % 2 === 0 ? 1 : -1) * amplitude;

  let d = `M 0 ${baseY + phase}`;
  for (let i = 0; i < segments; i++) {
    const x0 = i * step;
    const x1 = x0 + step;
    const cx = x0 + step / 2;
    const dir = i % 2 === 0 ? -1 : 1;
    const cy = baseY + phase + dir * amplitude;
    d += ` Q ${cx} ${cy} ${x1} ${baseY + phase}`;
  }
  d += ` L ${w} ${h} L 0 ${h} Z`;
  return d;
}

/** Linear interpolate between two #rrggbb hex colours. */
function lerpHex(a: string, b: string, t: number): string {
  const pa = hexToRgb(a);
  const pb = hexToRgb(b);
  const r = Math.round(pa.r + (pb.r - pa.r) * t);
  const g = Math.round(pa.g + (pb.g - pa.g) * t);
  const bl = Math.round(pa.b + (pb.b - pa.b) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace("#", "");
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}
