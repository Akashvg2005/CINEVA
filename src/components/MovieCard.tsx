"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Play } from "lucide-react";
import { formatRuntime } from "@/lib/format";
import { parseTrailerUrl } from "@/lib/media-links";
import { useMotionPreference } from "./MotionPreferenceProvider";
import type { MovieDTO } from "./HeroTrailer";

export function MovieCard({
  movie,
  isFocused = false,
  onFocus,
  metaOverride,
  badgeText,
}: {
  movie: MovieDTO | {
    id: string;
    slug: string;
    title: string;
    posterUrl: string;
    accentColor: string;
    genres: string[];
    rating?: string;
    durationMinutes?: number;
    imdbScore?: number;
    trailerUrl?: string;
  };
  isFocused?: boolean;
  onFocus?: () => void;
  metaOverride?: string;
  badgeText?: string;
}) {
  const { reducedMotion } = useMotionPreference();
  const cardRef = useRef<HTMLDivElement>(null);
  const glareRef = useRef<HTMLDivElement>(null);
  const [imgLoaded, setImgLoaded] = useState(false);

  const hasTrailer = movie.trailerUrl
    ? parseTrailerUrl(movie.trailerUrl).kind !== "none"
    : false;

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reducedMotion || !cardRef.current) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * 10; // up to ~5-6deg
    const ry = (px - 0.5) * 12;
    cardRef.current.style.transform = `perspective(900px) translate3d(0, -8px, 0) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    if (glareRef.current) {
      glareRef.current.style.opacity = "1";
      glareRef.current.style.background = `radial-gradient(240px circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(255,255,255,0.22), transparent 65%)`;
    }
  };

  const onLeave = () => {
    if (cardRef.current) {
      cardRef.current.style.transform = "perspective(900px) translate3d(0, 0, 0) rotateX(0deg) rotateY(0deg)";
    }
    if (glareRef.current) {
      glareRef.current.style.opacity = "0";
    }
  };

  const metaLine =
    metaOverride ??
    [
      movie.rating,
      movie.durationMinutes ? formatRuntime(movie.durationMinutes) : null,
      movie.genres?.[0],
    ]
      .filter(Boolean)
      .join(" · ");

  return (
    <Link
      href={`/movies/${movie.slug}`}
      onMouseEnter={onFocus}
      className="group block focus-visible:rounded-[16px]"
    >
      <div
        ref={cardRef}
        onMouseMove={onMove}
        onMouseLeave={onLeave}
        className="relative aspect-[2/3] overflow-hidden rounded-[14px] border bg-[#0e0e13] transition-[border-color,box-shadow,transform] duration-200 ease-out will-change-transform"
        style={{
          borderColor: isFocused
            ? `color-mix(in srgb, ${movie.accentColor} 60%, transparent)`
            : "rgba(255,255,255,0.08)",
          boxShadow: isFocused
            ? `0 22px 44px -18px ${movie.accentColor}66`
            : "0 14px 32px -18px rgba(0,0,0,0.85)",
        }}
      >
        <img
          src={movie.posterUrl}
          alt={movie.title}
          loading="lazy"
          onLoad={() => setImgLoaded(true)}
          className={`h-full w-full object-cover transition-all duration-500 ${
            imgLoaded ? "opacity-100 blur-0 scale-100" : "opacity-60 blur-sm scale-105"
          } group-hover:scale-[1.03]`}
        />

        {/* Pointer-tracking glare sweep */}
        <div
          ref={glareRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200"
        />

        {/* Subtle bottom scrim */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

        {badgeText && (
          <span
            className="absolute top-2.5 right-2.5 rounded-lg px-2 py-0.5 font-mono text-[10px] font-semibold text-[#07070a]"
            style={{ backgroundColor: movie.accentColor }}
          >
            {badgeText}
          </span>
        )}

        {hasTrailer && !badgeText && (
          <span
            title="Trailer available"
            className="absolute top-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-full border border-white/20 bg-black/65 text-[#f3eee6]"
          >
            <Play
              className="h-3 w-3 fill-current ml-0.5"
              style={{ color: movie.accentColor }}
            />
          </span>
        )}
      </div>

      {/* Caption below poster */}
      <div className="mt-3 space-y-1 px-0.5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-serif text-[17px] font-medium leading-tight text-[#f3eee6] truncate group-hover:text-[var(--cineva-accent)] transition-colors">
            {movie.title}
          </h3>
          {typeof movie.imdbScore === "number" && (
            <span
              className="shrink-0 font-mono text-[11px] font-semibold tabular-nums"
              style={{ color: movie.accentColor }}
            >
              {movie.imdbScore.toFixed(1)}
            </span>
          )}
        </div>
        <p className="font-sans text-[10px] uppercase tracking-[0.12em] text-[#a39e95] truncate">
          {metaLine}
        </p>
      </div>
    </Link>
  );
}
