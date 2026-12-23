/**
 * CINEVA Motion Tokens & Timing Constants
 * Shared across Framer Motion components for calm, cinema-grade choreography.
 */

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;
export const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const;

export const UI_SPRING = {
  type: "spring" as const,
  stiffness: 260,
  damping: 30,
};

export const DURATION = {
  micro: 0.15,
  standard: 0.25,
  major: 0.4,
  cinematic: 0.8,
} as const;
