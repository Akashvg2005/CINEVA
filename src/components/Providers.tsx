"use client";

import { SessionProvider } from "next-auth/react";
import type { ReactNode } from "react";
import { MotionPreferenceProvider } from "./MotionPreferenceProvider";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <MotionPreferenceProvider>{children}</MotionPreferenceProvider>
    </SessionProvider>
  );
}
