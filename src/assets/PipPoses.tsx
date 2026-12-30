import React from "react";
import { COLORS } from "../theme";
import type { PipPose } from "../schema";

/**
 * Placeholder Pip cutouts drawn as inline SVG so the template renders with no
 * external art. To use your own cutouts, drop PNGs in `public/pip/` named
 * `idle.png`, `pointing.png`, `surprised.png`, `waving.png` and flip
 * `USE_PNG_CUTOUTS` to true in `components/Pip.tsx`.
 *
 * Pip is a round papercut character: cream body, coral cheeks, olive scarf.
 */

const Face: React.FC<{ eyes: React.ReactNode; mouth: React.ReactNode }> = ({
  eyes,
  mouth,
}) => (
  <>
    {/* Cheeks */}
    <circle cx="112" cy="188" r="20" fill={COLORS.coral} opacity={0.75} />
    <circle cx="208" cy="188" r="20" fill={COLORS.coral} opacity={0.75} />
    {eyes}
    {mouth}
  </>
);

const PipBody: React.FC<{ children: React.ReactNode; arms: React.ReactNode }> = ({
  children,
  arms,
}) => (
  <svg width="320" height="440" viewBox="0 0 320 440">
    {/* Body */}
    <ellipse cx="160" cy="300" rx="120" ry="130" fill={COLORS.slate} />
    {/* Scarf */}
    <rect x="70" y="208" width="180" height="42" rx="21" fill={COLORS.olive} />
    {arms}
    {/* Head */}
    <circle cx="160" cy="150" r="118" fill={COLORS.cream} />
    {/* Hair tuft */}
    <path
      d="M150 40 q10 -24 24 -6 q14 -18 22 6 q18 -6 10 20 z"
      fill={COLORS.navy}
    />
    {children}
  </svg>
);

const idleEyes = (
  <>
    <circle cx="128" cy="150" r="13" fill={COLORS.navy} />
    <circle cx="192" cy="150" r="13" fill={COLORS.navy} />
  </>
);

const Idle: React.FC = () => (
  <PipBody
    arms={
      <>
        <rect x="36" y="270" width="54" height="120" rx="27" fill={COLORS.slate} transform="rotate(8 63 330)" />
        <rect x="230" y="270" width="54" height="120" rx="27" fill={COLORS.slate} transform="rotate(-8 257 330)" />
      </>
    }
  >
    <Face
      eyes={idleEyes}
      mouth={<path d="M140 182 q20 18 40 0" stroke={COLORS.navy} strokeWidth="6" fill="none" strokeLinecap="round" />}
    />
  </PipBody>
);

const Pointing: React.FC = () => (
  <PipBody
    arms={
      <>
        <rect x="36" y="275" width="54" height="110" rx="27" fill={COLORS.slate} transform="rotate(10 63 330)" />
        {/* Pointing arm raised to the right */}
        <rect x="236" y="150" width="54" height="150" rx="27" fill={COLORS.slate} transform="rotate(-42 263 225)" />
        <circle cx="300" cy="120" r="24" fill={COLORS.cream} />
      </>
    }
  >
    <Face
      eyes={idleEyes}
      mouth={<path d="M142 180 q18 22 38 2" stroke={COLORS.navy} strokeWidth="6" fill="none" strokeLinecap="round" />}
    />
  </PipBody>
);

const Surprised: React.FC = () => (
  <PipBody
    arms={
      <>
        <rect x="30" y="200" width="54" height="120" rx="27" fill={COLORS.slate} transform="rotate(26 57 260)" />
        <rect x="236" y="200" width="54" height="120" rx="27" fill={COLORS.slate} transform="rotate(-26 263 260)" />
      </>
    }
  >
    <Face
      eyes={
        <>
          <circle cx="128" cy="148" r="20" fill={COLORS.white} stroke={COLORS.navy} strokeWidth="4" />
          <circle cx="192" cy="148" r="20" fill={COLORS.white} stroke={COLORS.navy} strokeWidth="4" />
          <circle cx="128" cy="150" r="9" fill={COLORS.navy} />
          <circle cx="192" cy="150" r="9" fill={COLORS.navy} />
        </>
      }
      mouth={<ellipse cx="160" cy="190" rx="16" ry="22" fill={COLORS.navy} />}
    />
  </PipBody>
);

const Waving: React.FC = () => (
  <PipBody
    arms={
      <>
        <rect x="36" y="275" width="54" height="110" rx="27" fill={COLORS.slate} transform="rotate(10 63 330)" />
        {/* Waving arm up on the right */}
        <rect x="244" y="120" width="54" height="150" rx="27" fill={COLORS.slate} transform="rotate(20 271 195)" />
        <circle cx="300" cy="110" r="26" fill={COLORS.cream} />
      </>
    }
  >
    <Face
      eyes={<>
        <path d="M118 150 q10 -12 20 0" stroke={COLORS.navy} strokeWidth="6" fill="none" strokeLinecap="round" />
        <path d="M182 150 q10 -12 20 0" stroke={COLORS.navy} strokeWidth="6" fill="none" strokeLinecap="round" />
      </>}
      mouth={<path d="M136 178 q24 26 48 0" stroke={COLORS.navy} strokeWidth="6" fill="none" strokeLinecap="round" />}
    />
  </PipBody>
);

export const PIP_SVG: Record<PipPose, React.FC> = {
  idle: Idle,
  pointing: Pointing,
  surprised: Surprised,
  waving: Waving,
};
