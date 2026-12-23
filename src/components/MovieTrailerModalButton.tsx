"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ExternalLink, Play, X } from "lucide-react";
import { parseTrailerUrl } from "@/lib/media-links";
import { EASE_OUT, UI_SPRING } from "@/lib/motion";

export function MovieTrailerButton({
  trailerUrl,
  movieTitle,
  accentColor,
  variant = "default",
  label = "Watch Trailer",
}: {
  trailerUrl: string;
  movieTitle: string;
  accentColor?: string;
  variant?: "default" | "hero" | "compact";
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const parsed = parseTrailerUrl(trailerUrl);

  if (parsed.kind === "none") return null;

  const btnClass =
    variant === "hero"
      ? "cineva-btn-stage px-6 py-3.5 text-sm"
      : variant === "compact"
        ? "cineva-btn-glass px-3 py-1.5 text-[11px]"
        : "cineva-btn-glass px-5 py-2.5 text-xs";

  if (parsed.kind === "link" && parsed.watchUrl) {
    return (
      <a
        href={parsed.watchUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={btnClass}
      >
        <Play className="h-3.5 w-3.5" style={{ color: accentColor || "var(--accent)" }} />
        <span>{label}</span>
        <ExternalLink className="h-3 w-3 opacity-70" />
      </a>
    );
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={btnClass}>
        <Play
          className="h-3.5 w-3.5 fill-current"
          style={{ color: accentColor || "var(--accent)" }}
        />
        <span>{label}</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`${movieTitle} official trailer`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md"
            style={{ backgroundColor: "rgba(12, 15, 19, 0.85)" }}
          >
            {/* Dark cinema letterbox bars sliding in */}
            <motion.div
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              exit={{ scaleY: 0 }}
              transition={{ duration: 0.45, ease: EASE_OUT }}
              className="pointer-events-none fixed top-0 inset-x-0 h-8 origin-top bg-[#0c0f13] hidden sm:block"
            />
            <motion.div
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              exit={{ scaleY: 0 }}
              transition={{ duration: 0.45, ease: EASE_OUT }}
              className="pointer-events-none fixed bottom-0 inset-x-0 h-8 origin-bottom bg-[#0c0f13] hidden sm:block"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={UI_SPRING}
              onClick={(e) => e.stopPropagation()}
              className="cineva-stage relative w-full max-w-5xl overflow-hidden rounded-2xl border border-white/12 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: "var(--accent)" }}
                  />
                  <span className="truncate font-serif text-lg font-medium text-[#e9edf2]">
                    {movieTitle}
                  </span>
                  <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-[0.18em] text-[#9aa5b1]">
                    Official Trailer
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {parsed.watchUrl && (
                    <a
                      href={parsed.watchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hidden sm:inline-flex items-center gap-1 rounded-full border border-white/15 px-3 py-1 text-[11px] text-[#c9d6df] hover:text-white hover:border-white/30 transition"
                    >
                      Source <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close trailer"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-[#e9edf2] hover:border-white/35 transition"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="aspect-video w-full bg-black">
                {parsed.kind === "youtube" || parsed.kind === "vimeo" ? (
                  <iframe
                    src={parsed.embedUrl ?? undefined}
                    title={`${movieTitle} Trailer`}
                    allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                    allowFullScreen
                    className="h-full w-full"
                  />
                ) : (
                  <video
                    src={parsed.embedUrl ?? undefined}
                    controls
                    autoPlay
                    playsInline
                    className="h-full w-full bg-black"
                  />
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
