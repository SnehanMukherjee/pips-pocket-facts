import React from "react";
import { Img, interpolate, spring, staticFile, useVideoConfig } from "remotion";
import type { PipPose } from "../schema";
import { PIP_SVG } from "../assets/PipPoses";

/**
 * Flip this to true once you've added your own cutout PNGs in `public/pip/`
 * (idle.png, pointing.png, surprised.png, waving.png). Until then the inline
 * SVG placeholders are used so the template renders with no missing assets.
 */
const USE_PNG_CUTOUTS = false;

/**
 * Pip the papercut host. Enters with a spring pop, then gently floats, tilts
 * and bounces on a continuous loop, with a soft contact shadow on the ground.
 */
export const Pip: React.FC<{
  pose: PipPose;
  /** Local scene frame (0 = scene start) used to retrigger the entrance pop. */
  localFrame: number;
  /** Absolute composition frame, so idle motion flows across scene cuts. */
  globalFrame: number;
}> = ({ pose, localFrame, globalFrame }) => {
  const { fps } = useVideoConfig();

  const enter = spring({
    frame: localFrame,
    fps,
    config: { damping: 12, mass: 0.8, stiffness: 110 },
  });
  const enterScale = interpolate(enter, [0, 1], [0.6, 1]);
  const enterOpacity = interpolate(enter, [0, 0.4], [0, 1], {
    extrapolateRight: "clamp",
  });

  // Continuous idle motion driven by the global frame so it reads as one
  // uninterrupted performance across scene cuts.
  const t = globalFrame / fps;
  const floatY = Math.sin(t * 1.6) * 14;
  const tilt = Math.sin(t * 0.9) * 3;
  const bounce = Math.abs(Math.sin(t * 1.6)) * 6;

  const Placeholder = PIP_SVG[pose];

  return (
    <div
      style={{
        position: "absolute",
        bottom: 470,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        opacity: enterOpacity,
      }}
    >
      <div style={{ position: "relative", transformOrigin: "bottom center" }}>
        {/* Contact shadow on the mustard band. */}
        <div
          style={{
            position: "absolute",
            bottom: -24 + bounce,
            left: "50%",
            width: 230,
            height: 46,
            marginLeft: -115,
            borderRadius: "50%",
            background: "rgba(20, 8, 30, 0.38)",
            filter: "blur(14px)",
            transform: `scale(${1 - bounce / 120})`,
          }}
        />
        <div
          style={{
            transform: `translateY(${floatY - bounce}px) rotate(${tilt}deg) scale(${enterScale})`,
            transformOrigin: "bottom center",
            filter:
              "drop-shadow(0 20px 20px rgba(20,8,30,0.45)) drop-shadow(0 4px 4px rgba(20,8,30,0.35))",
          }}
        >
          {USE_PNG_CUTOUTS ? (
            <Img src={staticFile(`pip/${pose}.png`)} style={{ width: 320 }} />
          ) : (
            <Placeholder />
          )}
        </div>
      </div>
    </div>
  );
};
