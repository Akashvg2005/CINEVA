"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type CinevaTheme = "storm" | "sky" | "honeydew";

interface ThemeContextValue {
  theme: CinevaTheme;
  setTheme: (next: CinevaTheme) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "storm",
  setTheme: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}

const DEFAULT_ACCENTS: Record<CinevaTheme, { accent: string; accent2: string }> = {
  storm: { accent: "#9FC3D9", accent2: "#C9D6DF" },
  sky: { accent: "#3E7CB1", accent2: "#9CC7E6" },
  honeydew: { accent: "#3F7F52", accent2: "#C9E4CF" },
};

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
  );
}

function relativeLuminance(r: number, g: number, b: number): number {
  const srgb = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * srgb[0] + 0.7152 * srgb[1] + 0.0722 * srgb[2];
}

/**
 * Adjusts a movie poster accent color so it stays legible and refined
 * inside the active theme (lightened on Storm Gray, deepened on light themes).
 */
export function adjustAccentForTheme(
  rawHex: string | undefined,
  theme: CinevaTheme
): string {
  const fallback = DEFAULT_ACCENTS[theme].accent;
  if (!rawHex) return fallback;
  const rgb = hexToRgb(rawHex);
  if (!rgb) return fallback;

  let [r, g, b] = rgb;
  const lum = relativeLuminance(r, g, b);

  if (theme === "storm") {
    // Keep soft & luminous against #1B1F24 without becoming harsh neon
    if (lum < 0.34) {
      r = r + (235 - r) * 0.45;
      g = g + (238 - g) * 0.45;
      b = b + (242 - b) * 0.45;
    }
    return rgbToHex(r, g, b);
  }

  // Light themes (sky / honeydew): ensure strong WCAG contrast on pale canvas
  if (lum > 0.28) {
    r = r * 0.56;
    g = g * 0.56;
    b = b * 0.56;
  }
  return rgbToHex(r, g, b);
}

export function clearDynamicPosterAccent() {
  if (typeof document === "undefined") return;
  document.documentElement.style.removeProperty("--poster-accent");
  document.documentElement.style.removeProperty("--poster-accent-2");
}

export function applyDynamicPosterAccent(
  accentHex: string | undefined,
  secondaryHex: string | undefined,
  theme: CinevaTheme
) {
  if (typeof document === "undefined") return;
  const adjusted = adjustAccentForTheme(accentHex, theme);
  document.documentElement.style.setProperty("--poster-accent", adjusted);
  if (secondaryHex && hexToRgb(secondaryHex)) {
    document.documentElement.style.setProperty("--poster-accent-2", secondaryHex);
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<CinevaTheme>("storm");

  useEffect(() => {
    const id = setTimeout(() => {
      const saved = window.localStorage.getItem("cineva_theme");
      if (saved === "storm" || saved === "sky" || saved === "honeydew") {
        setThemeState(saved);
        document.documentElement.dataset.theme = saved;
      } else {
        const prefersLight = window.matchMedia("(prefers-color-scheme: light)").matches;
        const initial: CinevaTheme = prefersLight ? "sky" : "storm";
        setThemeState(initial);
        document.documentElement.dataset.theme = initial;
      }
    }, 0);
    return () => clearTimeout(id);
  }, []);

  const setTheme = (next: CinevaTheme) => {
    setThemeState(next);
    document.documentElement.dataset.theme = next;
    window.localStorage.setItem("cineva_theme", next);
    // Clear poster override briefly so the theme's signature palette shines cleanly
    clearDynamicPosterAccent();
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}
