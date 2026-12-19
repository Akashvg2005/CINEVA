"use client";

import { useState } from "react";
import { Play, X } from "lucide-react";

export function MovieTrailerButton({
  trailerUrl,
  movieTitle,
  accentColor,
}: {
  trailerUrl: string;
  movieTitle: string;
  accentColor: string;
}) {
  const [open, setOpen] = useState(false);
  const ytKey = trailerUrl.startsWith("youtube://")
    ? trailerUrl.replace("youtube://", "")
    : null;
  const isDirectVideo =
    trailerUrl.endsWith(".mp4") ||
    trailerUrl.endsWith(".webm") ||
    trailerUrl.endsWith(".m4v");

  if (!ytKey && !isDirectVideo) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/50 px-5 py-2.5 text-xs font-semibold text-white backdrop-blur-md hover:bg-white/15 transition"
      >
        <Play className="h-3.5 w-3.5" style={{ color: accentColor }} />
        Watch Official Trailer
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={`${movieTitle} official trailer`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
        >
          <div className="relative w-full max-w-4xl overflow-hidden rounded-2xl border border-white/20 bg-black shadow-2xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close trailer"
              className="absolute top-3 right-3 z-10 rounded-full bg-black/75 p-2 text-white hover:bg-white/20 transition"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="aspect-video w-full">
              {ytKey ? (
                <iframe
                  src={`https://www.youtube.com/embed/${ytKey}?autoplay=1&rel=0`}
                  title={`${movieTitle} Trailer`}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full"
                />
              ) : (
                <video
                  src={trailerUrl}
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
