"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { MotionConfig } from "framer-motion";

interface MotionPreferenceContextValue {
  reducedMotion: boolean;
  toggleReducedMotion: () => void;
}

const MotionPreferenceContext = createContext<MotionPreferenceContextValue>({
  reducedMotion: false,
  toggleReducedMotion: () => {},
});

export function useMotionPreference() {
  return useContext(MotionPreferenceContext);
}

export function MotionPreferenceProvider({ children }: { children: ReactNode }) {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => {
      const saved = window.localStorage.getItem("cineva_reduced_motion");
      if (saved === "true") {
        setReducedMotion(true);
      } else if (saved === null) {
        const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
        if (mq.matches) setReducedMotion(true);
      }
    }, 0);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.reducedMotion = String(reducedMotion);
  }, [reducedMotion]);

  const toggleReducedMotion = () => {
    setReducedMotion((prev) => {
      const next = !prev;
      window.localStorage.setItem("cineva_reduced_motion", String(next));
      return next;
    });
  };

  return (
    <MotionPreferenceContext.Provider
      value={{ reducedMotion, toggleReducedMotion }}
    >
      <MotionConfig reducedMotion={reducedMotion ? "always" : "user"}>
        {children}
      </MotionConfig>
    </MotionPreferenceContext.Provider>
  );
}
