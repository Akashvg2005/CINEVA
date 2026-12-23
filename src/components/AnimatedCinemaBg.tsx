"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useMotionPreference } from "./MotionPreferenceProvider";

const DUST_PARTICLES = Array.from({ length: 32 }, (_, i) => ({
  id: i,
  left: `${(i * 31) % 100}%`,
  top: `${20 + ((i * 23) % 75)}%`,
  size: i % 5 === 0 ? 2.5 : 1.5,
  opacity: 0.12 + ((i * 7) % 18) / 100,
  duration: `${16 + ((i * 5) % 14)}s`,
  delay: `-${(i * 3) % 18}s`,
  dx: `${((i % 2 === 0 ? 1 : -1) * (8 + ((i * 4) % 24)))}px`,
}));

export function AnimatedCinemaBg() {
  const { reducedMotion } = useMotionPreference();
  const pathname = usePathname();
  const layerRef = useRef<HTMLDivElement>(null);

  const isPortal = pathname?.startsWith("/theater") || pathname?.startsWith("/admin");
  const showDust =
    !reducedMotion && (pathname === "/" || pathname?.startsWith("/shows"));

  // Subtle GPU-only mouse parallax (6-12px shift)
  useEffect(() => {
    if (reducedMotion || typeof window === "undefined") return;
    if (!window.matchMedia("(pointer: fine)").matches) return;

    let rafId = 0;
    let targetX = 0;
    let targetY = 0;

    const onMove = (e: MouseEvent) => {
      targetX = (e.clientX / window.innerWidth - 0.5) * 18;
      targetY = (e.clientY / window.innerHeight - 0.5) * 14;
      if (!rafId) {
        rafId = window.requestAnimationFrame(() => {
          if (layerRef.current) {
            layerRef.current.style.transform = `translate3d(${targetX.toFixed(1)}px, ${targetY.toFixed(1)}px, 0)`;
          }
          rafId = 0;
        });
      }
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    return () => {
      window.removeEventListener("mousemove", onMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Layer 0: Ink Base vertical gradient */}
      <div
        className="absolute inset-0"
        style={{
          background: "linear-gradient(180deg, #07070a 0%, #09080d 55%, #0b0a10 100%)",
        }}
      />

      {/* Layer 1: Ambient drifting blobs in focused poster accent */}
      <div
        ref={layerRef}
        className="absolute inset-0 transition-transform duration-500 ease-out will-change-transform"
        style={{ opacity: isPortal ? 0.58 : 1 }}
      >
        <div className="cineva-ambient-blob cineva-blob-1" />
        <div className="cineva-ambient-blob cineva-blob-2" />
        <div className="cineva-ambient-blob cineva-blob-3" />
      </div>

      {/* Layer 2: Soft top-center projector spotlight */}
      <div
        className="absolute inset-0 transition-opacity duration-700"
        style={{
          background:
            "radial-gradient(ellipse 68% 42% at 50% -6%, color-mix(in srgb, var(--cineva-accent) 16%, transparent) 0%, transparent 72%)",
          opacity: isPortal ? 0.65 : 1,
        }}
      />

      {/* Layer 5 (Hero & Seat Map): Subtle drifting dust motes */}
      {showDust && (
        <div className="absolute inset-0 hidden sm:block overflow-hidden">
          {DUST_PARTICLES.map((p) => (
            <span
              key={p.id}
              className="cineva-dust-mote"
              style={
                {
                  left: p.left,
                  top: p.top,
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  "--dust-opacity": p.opacity,
                  "--dust-dur": p.duration,
                  "--dust-delay": p.delay,
                  "--dust-dx": p.dx,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Layer 3: Stepped 35mm film grain (desktop only for mobile perf) */}
      <div className="cineva-grain-overlay hidden md:block" />

      {/* Layer 4: Edge Vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 75% 70% at 50% 45%, transparent 38%, rgba(0,0,0,0.58) 100%)",
        }}
      />
    </div>
  );
}
