"use client";

import { useMotionPreference } from "./MotionPreferenceProvider";

export function AnimatedCinemaBg() {
  const { reducedMotion } = useMotionPreference();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#06060b]"
    >
      {/* Subtle drifting cinema aurora orbs (GPU transform only) */}
      <div
        className={`cineva-orb cineva-orb-1 ${reducedMotion ? "cineva-paused" : ""}`}
      />
      <div
        className={`cineva-orb cineva-orb-2 ${reducedMotion ? "cineva-paused" : ""}`}
      />
      <div
        className={`cineva-orb cineva-orb-3 ${reducedMotion ? "cineva-paused" : ""}`}
      />

      {/* Sweeping projector light beam */}
      <div
        className={`cineva-beam ${reducedMotion ? "cineva-paused" : ""}`}
      />

      {/* Crisp micro-dot architectural grid mask */}
      <div className="cineva-dot-grid absolute inset-0" />

      {/* Top warm vignette + bottom anchor fade */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_90%_55%_at_50%_-10%,color-mix(in_srgb,var(--cineva-accent)_16%,transparent),transparent_70%)] transition-all duration-700" />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#050508]/90" />
    </div>
  );
}
