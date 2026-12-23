"use client";

import { SessionProvider } from "next-auth/react";
import type { ReactNode } from "react";
import { MotionPreferenceProvider } from "./MotionPreferenceProvider";
import { ThemeProvider } from "./ThemeProvider";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <ThemeProvider>
        <MotionPreferenceProvider>{children}</MotionPreferenceProvider>
      </ThemeProvider>
    </SessionProvider>
  );
}
