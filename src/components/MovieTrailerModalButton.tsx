"use client";

import { useState } from "react";
import { ExternalLink, Play, X } from "lucide-react";
import { parseTrailerUrl } from "@/lib/media-links";

export function MovieTrailerButton({
  trailerUrl,
  movieTitle,
  accentColor,
  variant = "default",
  label = "Watch Trailer",
}: {
  trailerUrl: string;
  movieTitle: string;
  accentColor: string;
  variant?: "default" | "hero" | "compact";
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const parsed = parseTrailerUrl(trailerUrl);

  if (parsed.kind === "none") return null;

  if (parsed.kind === "link" && parsed.watchUrl) {
    return (
      <a
        href={parsed.watchUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={
          variant === "hero"
            ? "inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.08] px-6 py-3.5 text-sm font-medium text-white backdrop-blur-md hover:bg-white/[0.15] transition"
            : variant === "compact"
              ? "inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[11px] font-medium text-zinc-200 hover:bg-white/15 transition"
              : "inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-5 py-2.5 text-xs font-semibold text-white backdrop-blur-md hover:bg-white/15 transition"
        }
      >
        <Play className="h-3.5 w-3.5" style={{ color: accentColor }} />
        <span>{label}</span>
        <ExternalLink className="h-3 w-3 opacity-60" />
      </a>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          variant === "hero"
            ? "inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.08] px-6 py-3.5 text-sm font-medium text-white backdrop-blur-md hover:bg-white/[0.16] transition"
            : variant === "compact"
              ? "inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[11px] font-medium text-zinc-200 hover:bg-white/15 transition"
              : "inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-5 py-2.5 text-xs font-semibold text-white backdrop-blur-md hover:bg-white/15 transition"
        }
      >
        <Play className="h-3.5 w-3.5 fill-current" style={{ color: accentColor }} />
        <span>{label}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${movieTitle} official trailer`}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-4xl overflow-hidden rounded-3xl border border-white/15 bg-[#09090d] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: accentColor }}
                />
                <span className="truncate font-serif text-lg font-semibold text-white">
                  {movieTitle}
                </span>
                <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
                  Official Trailer
                </span>
              </div>
              <div className="flex items-center gap-2">
                {parsed.watchUrl && (
                  <a
                    href={parsed.watchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hidden sm:inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-zinc-300 hover:bg-white/10 transition"
                  >
                    Open Source <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close trailer"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition"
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
          </div>
        </div>
      )}
    </>
  );
}
