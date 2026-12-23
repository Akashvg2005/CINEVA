"use client";

import { useMotionPreference } from "./MotionPreferenceProvider";

export function AnimatedCinemaBg() {
  const { reducedMotion } = useMotionPreference();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-gradient-to-b from-[#f8fbff] via-[#f1f7fd] to-[#e9f3fb]"
    >
      <div
        className={`frost-wash frost-wash-1 ${reducedMotion ? "animate-none!" : ""}`}
        style={reducedMotion ? { animation: "none" } : undefined}
      />
      <div
        className={`frost-wash frost-wash-2 ${reducedMotion ? "animate-none!" : ""}`}
        style={reducedMotion ? { animation: "none" } : undefined}
      />
      <div
        className={`frost-wash frost-wash-3 ${reducedMotion ? "animate-none!" : ""}`}
        style={reducedMotion ? { animation: "none" } : undefined}
      />
      <div className="frost-hairline-grid absolute inset-0" />
    </div>
  );
}
