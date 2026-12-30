import React from "react";
import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { COLORS, VIDEO } from "../theme";
import { PaperGrain } from "./PaperGrain";

/** One wavy concentric layer as a paper cutout with a soft shadow. */
const WaveLayer: React.FC<{
  index: number;
  total: number;
  drift: number;
  backColor: string;
  frontColor: string;
}> = ({ index, total, drift, backColor, frontColor }) => {
  // Lerp fill from the back colour (far layer) to the front colour (near).
  const t = index / (total - 1);
  const fill = lerpHex(backColor, frontColor, t);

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
 * Concentric wavy background with paper grain and a slow vertical parallax
 * drift. By default it uses the plum palette; pass `colors` (two or more hex
 * values) to tween the whole stack through a custom ramp over the clip, so the
 * mood can shift from scene to scene.
 */
export const Background: React.FC<{ colors?: string[] }> = ({ colors }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const layerCount = 5;

  // Slow sinusoidal drift across the whole clip (~8s period).
  const drift = interpolate(
    Math.sin((frame / (VIDEO.fps * 8)) * Math.PI * 2),
    [-1, 1],
    [-18, 18],
  );

  // Pick the base (far) colour. With a custom ramp we tween across the ramp
  // over the whole composition; the near colour is a lightened variant so the
  // concentric layers still read as distinct paper cutouts.
  const ramp =
    colors && colors.length > 0
      ? colors.length === 1
        ? [colors[0], colors[0]]
        : colors
      : [COLORS.plumDark, COLORS.plumLight];

  const backColor = sampleRamp(ramp, frame, durationInFrames);
  const frontColor = lighten(backColor, 0.18);

  return (
    <AbsoluteFill style={{ backgroundColor: backColor }}>
      {Array.from({ length: layerCount }).map((_, i) => (
        <WaveLayer
          key={i}
          index={i}
          total={layerCount}
          drift={drift}
          backColor={backColor}
          frontColor={frontColor}
        />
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

/**
 * Sample a colour ramp at the current frame, tweening evenly between the ramp
 * stops across the whole composition.
 */
function sampleRamp(ramp: string[], frame: number, total: number): string {
  if (ramp.length === 1) {
    return ramp[0];
  }
  const span = Math.max(1, total - 1);
  const p = Math.min(1, Math.max(0, frame / span)); // 0..1 over the clip
  const scaled = p * (ramp.length - 1);
  const i = Math.min(ramp.length - 2, Math.floor(scaled));
  const local = scaled - i;
  return lerpHex(ramp[i], ramp[i + 1], local);
}

/** Lighten a colour toward white by `amount` (0..1). Accepts hex or rgb(). */
function lighten(color: string, amount: number): string {
  const { r, g, b } = toRgb(color);
  const lr = Math.round(r + (255 - r) * amount);
  const lg = Math.round(g + (255 - g) * amount);
  const lb = Math.round(b + (255 - b) * amount);
  return `rgb(${lr}, ${lg}, ${lb})`;
}

/** Linear interpolate between two colours (hex or rgb()). */
function lerpHex(a: string, b: string, t: number): string {
  const pa = toRgb(a);
  const pb = toRgb(b);
  const r = Math.round(pa.r + (pb.r - pa.r) * t);
  const g = Math.round(pa.g + (pb.g - pa.g) * t);
  const bl = Math.round(pa.b + (pb.b - pa.b) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

/** Parse a `#rrggbb`, `#rgb`, or `rgb(r, g, b)` colour into components. */
function toRgb(color: string): { r: number; g: number; b: number } {
  const c = color.trim();
  const rgbMatch = c.match(/^rgba?\(([^)]+)\)$/i);
  if (rgbMatch) {
    const [r, g, b] = rgbMatch[1].split(",").map((v) => parseInt(v, 10));
    return { r: r || 0, g: g || 0, b: b || 0 };
  }
  let clean = c.replace("#", "");
  if (clean.length === 3) {
    clean = clean
      .split("")
      .map((ch) => ch + ch)
      .join("");
  }
  return {
    r: parseInt(clean.slice(0, 2), 16) || 0,
    g: parseInt(clean.slice(2, 4), 16) || 0,
    b: parseInt(clean.slice(4, 6), 16) || 0,
  };
}
