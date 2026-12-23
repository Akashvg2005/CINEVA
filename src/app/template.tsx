"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { EASE_OUT } from "@/lib/motion";
import { useMotionPreference } from "@/components/MotionPreferenceProvider";

/**
 * Route fade transition — intentionally avoids persistent CSS `transform`
 * so `position: fixed` overlays (3D fullscreen auditorium, modals) never get
 * trapped inside a transformed stacking context.
 */
export default function Template({ children }: { children: ReactNode }) {
  const { reducedMotion } = useMotionPreference();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reducedMotion ? 0.15 : 0.28, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}
