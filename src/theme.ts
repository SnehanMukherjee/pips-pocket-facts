/**
 * Shared design tokens for the "Pip's Pocket Facts" papercut collage look.
 * Centralised so every component stays on-palette.
 */

export const VIDEO = {
  width: 1080,
  height: 1920,
  fps: 30,
} as const;

export const COLORS = {
  plumDark: "#3D214A",
  plumLight: "#5A3568",
  coral: "#E8654C",
  mustard: "#E8B931",
  slate: "#47617E",
  cream: "#F7F0E1",
  olive: "#6B7C4B",
  navy: "#1A1B33",
  white: "#FFFFFF",
} as const;

/** Soft layered-paper drop shadow used throughout the collage. */
export const PAPER_SHADOW =
  "drop-shadow(0 14px 18px rgba(20, 8, 30, 0.45)) drop-shadow(0 3px 4px rgba(20, 8, 30, 0.35))";
