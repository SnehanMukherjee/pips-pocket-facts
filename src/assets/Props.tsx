import React from "react";
import { COLORS } from "../theme";
import type { PropName } from "../schema";

/**
 * Inline SVG prop cards. Swap for your own PNG/SVG by setting `USE_PNG_PROPS`
 * in `components/PropCard.tsx` and adding files to `public/props/<name>.png`.
 */

const Phone: React.FC = () => (
  <svg width="260" height="300" viewBox="0 0 260 300">
    <rect x="30" y="10" width="200" height="280" rx="34" fill={COLORS.navy} />
    <rect x="46" y="40" width="168" height="220" rx="12" fill={COLORS.cream} />
    <circle cx="130" cy="275" r="10" fill={COLORS.cream} />
    {/* Map pin */}
    <path d="M130 90 c-34 0 -58 26 -58 58 c0 42 58 78 58 78 s58 -36 58 -78 c0 -32 -24 -58 -58 -58 z" fill={COLORS.coral} />
    <circle cx="130" cy="146" r="22" fill={COLORS.cream} />
  </svg>
);

const Satellite: React.FC = () => (
  <svg width="300" height="260" viewBox="0 0 300 260">
    {/* Body */}
    <rect x="124" y="96" width="52" height="68" rx="10" fill={COLORS.slate} />
    {/* Solar panels */}
    <rect x="20" y="104" width="96" height="52" rx="6" fill={COLORS.olive} />
    <rect x="184" y="104" width="96" height="52" rx="6" fill={COLORS.olive} />
    <line x1="20" y1="130" x2="116" y2="130" stroke={COLORS.cream} strokeWidth="3" />
    <line x1="184" y1="130" x2="280" y2="130" stroke={COLORS.cream} strokeWidth="3" />
    {/* Dish */}
    <ellipse cx="150" cy="70" rx="46" ry="26" fill={COLORS.cream} transform="rotate(-18 150 70)" />
    <circle cx="150" cy="70" r="8" fill={COLORS.coral} />
    <line x1="150" y1="70" x2="150" y2="96" stroke={COLORS.slate} strokeWidth="6" />
    {/* Signal waves */}
    <path d="M196 40 q24 -10 44 10" stroke={COLORS.mustard} strokeWidth="6" fill="none" strokeLinecap="round" />
    <path d="M204 22 q36 -14 64 18" stroke={COLORS.mustard} strokeWidth="6" fill="none" strokeLinecap="round" />
  </svg>
);

const Clock: React.FC = () => (
  <svg width="260" height="260" viewBox="0 0 260 260">
    <circle cx="130" cy="130" r="112" fill={COLORS.cream} stroke={COLORS.navy} strokeWidth="12" />
    <circle cx="130" cy="130" r="10" fill={COLORS.coral} />
    {/* Hour + minute hands */}
    <line x1="130" y1="130" x2="130" y2="66" stroke={COLORS.navy} strokeWidth="10" strokeLinecap="round" />
    <line x1="130" y1="130" x2="182" y2="150" stroke={COLORS.slate} strokeWidth="10" strokeLinecap="round" />
    {[0, 90, 180, 270].map((a) => {
      const r = (a * Math.PI) / 180;
      const x = 130 + Math.sin(r) * 92;
      const y = 130 - Math.cos(r) * 92;
      return <circle key={a} cx={x} cy={y} r="7" fill={COLORS.navy} />;
    })}
  </svg>
);

const Qr: React.FC = () => {
  // Deterministic pseudo-random grid so it looks like a QR code.
  const size = 9;
  const cells: React.ReactNode[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const on = (x * 7 + y * 13 + x * y * 3) % 5 < 2;
      const corner =
        (x < 3 && y < 3) || (x > size - 4 && y < 3) || (x < 3 && y > size - 4);
      if (on || corner) {
        cells.push(
          <rect
            key={`${x}-${y}`}
            x={14 + x * 24}
            y={14 + y * 24}
            width="22"
            height="22"
            rx="4"
            fill={COLORS.navy}
          />,
        );
      }
    }
  }
  return (
    <svg width="252" height="252" viewBox="0 0 252 252">
      <rect width="252" height="252" rx="20" fill={COLORS.cream} />
      {cells}
    </svg>
  );
};

export const PROP_SVG: Record<PropName, React.FC> = {
  phone: Phone,
  satellite: Satellite,
  clock: Clock,
  qr: Qr,
};
