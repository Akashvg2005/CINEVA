"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ChevronRight,
  ExternalLink,
  Pause,
  Play,
  Ticket,
} from "lucide-react";
import { formatRuntime } from "@/lib/format";
import { parseTrailerUrl, resolveMovieImdbUrl } from "@/lib/media-links";
import { EASE_OUT } from "@/lib/motion";
import { MagneticWrap } from "./MagneticButton";
import { useMotionPreference } from "./MotionPreferenceProvider";
import { MovieTrailerButton } from "./MovieTrailerModalButton";

export interface MovieDTO {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  synopsis: string;
  director: string;
  cast: string[];
  genres: string[];
  moodTags: string[];
  durationMinutes: number;
  rating: string;
  releaseDate: string;
  posterUrl: string;
  backdropUrl: string;
  trailerUrl: string;
  imdbId?: string | null;
  imdbUrl?: string | null;
  accentColor: string;
  secondaryColor: string;
  imdbScore: number;
  featured: boolean;
}

export function HeroTrailer({
  movies,
  activeIndex,
  onSelectIndex,
}: {
  movies: MovieDTO[];
  activeIndex: number;
  onSelectIndex: (index: number) => void;
}) {
  const movie = movies[activeIndex] ?? movies[0];
  const { reducedMotion } = useMotionPreference();
  const [isPlaying, setIsPlaying] = useState(true);
  const [introDone, setIntroDone] = useState(false);
  const glowRef = useRef<HTMLDivElement>(null);

  const parsedTrailer = parseTrailerUrl(movie?.trailerUrl);
  const isDirectVideo = parsedTrailer.kind === "video";
  const imdbHref = movie ? resolveMovieImdbUrl(movie) : null;

  useEffect(() => {
    if (!isPlaying || movies.length <= 1 || reducedMotion) return;
    const id = window.setInterval(() => {
      onSelectIndex((activeIndex + 1) % movies.length);
    }, 9500);
    return () => window.clearInterval(id);
  }, [isPlaying, activeIndex, movies.length, reducedMotion, onSelectIndex]);

  useEffect(() => {
    if (reducedMotion) {
      setIntroDone(true);
      return;
    }
    const timer = window.setTimeout(() => setIntroDone(true), 1600);
    const skip = () => setIntroDone(true);
    window.addEventListener("keydown", skip, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", skip);
    };
  }, [reducedMotion]);

  const onMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (reducedMotion || !glowRef.current) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    glowRef.current.style.opacity = "1";
    glowRef.current.style.background = `radial-gradient(300px circle at ${x}px ${y}px, color-mix(in srgb, var(--accent) 18%, transparent), transparent 70%)`;
  };

  if (!movie) return null;

  const titleWords = movie.title.split(" ");

  return (
    <section
      onMouseMove={onMouseMove}
      onMouseLeave={() => {
        if (glowRef.current) glowRef.current.style.opacity = "0";
      }}
      onClick={() => {
        if (!introDone) setIntroDone(true);
      }}
      className="cineva-stage relative min-h-[88vh] w-full overflow-hidden flex flex-col justify-end"
    >
      {/* Full-bleed Backdrop with Ken Burns zoom */}
      <motion.div
        key={movie.id}
        initial={reducedMotion ? { opacity: 0.9 } : { opacity: 0.25, scale: 1.08 }}
        animate={{ opacity: 1, scale: reducedMotion ? 1 : 1.01 }}
        transition={{ duration: reducedMotion ? 0.25 : 1.35, ease: EASE_OUT }}
        className="absolute inset-0 z-0 will-change-transform"
      >
        {isDirectVideo ? (
          <video
            src={parsedTrailer.embedUrl ?? undefined}
            poster={movie.backdropUrl}
            autoPlay
            muted
            loop
            playsInline
            className="h-full w-full object-cover opacity-85"
          />
        ) : (
          <img
            src={movie.backdropUrl}
            alt={`${movie.title} theatrical frame`}
            fetchPriority="high"
            decoding="sync"
            className="h-full w-full object-cover opacity-85"
          />
        )}

        {/* Always-dark legibility scrim fading into --ink at bottom */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, rgba(16,20,25,0.92) 0%, rgba(16,20,25,0.62) 48%, rgba(16,20,25,0.16) 100%)",
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(16,20,25,0.38) 0%, transparent 32%, rgba(16,20,25,0.72) 78%, var(--ink) 100%)",
          }}
        />
      </motion.div>

      {/* Cursor-following soft accent glow (desktop only) */}
      <div
        ref={glowRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[2] opacity-0 transition-opacity duration-300 hidden md:block"
      />

      {/* Retracting 2.39:1 Letterbox Cinema Bars in stage tone */}
      <motion.div
        aria-hidden="true"
        initial={reducedMotion ? { scaleY: 0 } : { scaleY: 1 }}
        animate={{ scaleY: 0 }}
        transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.12 }}
        className="pointer-events-none absolute top-0 inset-x-0 z-20 h-14 origin-top"
        style={{ backgroundColor: "var(--stage-deep)" }}
      />
      <motion.div
        aria-hidden="true"
        initial={reducedMotion ? { scaleY: 0 } : { scaleY: 1 }}
        animate={{ scaleY: 0 }}
        transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.12 }}
        className="pointer-events-none absolute bottom-0 inset-x-0 z-20 h-14 origin-bottom"
        style={{ backgroundColor: "var(--stage-deep)" }}
      />

      {/* Foreground Copy */}
      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-12 pt-32 sm:px-6 lg:pb-16">
        <div className="max-w-3xl space-y-5">
          <div className="flex flex-wrap items-center gap-3 font-sans text-[11px] uppercase tracking-[0.14em] text-[#b9c4cf]">
            <span className="font-semibold text-[#e9edf2]">Featured Screening</span>
            <span className="text-white/30">·</span>
            <span className="text-[#e9edf2]">{movie.rating}</span>
            <span className="text-white/30">·</span>
            <span>{formatRuntime(movie.durationMinutes)}</span>
            <span className="text-white/30">·</span>
            <span className="font-mono font-medium tabular-nums text-[#e0a458]">
              IMDb {movie.imdbScore.toFixed(1)}
            </span>
          </div>

          <h1
            className="font-serif font-medium text-[#f4f7fa] tracking-[-0.025em] leading-[0.98]"
            style={{ fontSize: "clamp(42px, 7vw, 90px)" }}
          >
            {titleWords.map((word, wIdx) => (
              <span
                key={`${movie.id}-${wIdx}`}
                className="inline-block overflow-hidden mr-[0.22em] pb-1 align-bottom"
              >
                <motion.span
                  initial={
                    reducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: "100%" }
                  }
                  animate={{ opacity: 1, y: "0%" }}
                  transition={{
                    duration: 0.58,
                    ease: EASE_OUT,
                    delay: reducedMotion ? 0 : 0.06 + wIdx * 0.055,
                  }}
                  className="inline-block"
                >
                  {word}
                </motion.span>
              </span>
            ))}
          </h1>

          <p className="font-serif italic text-lg sm:text-2xl text-[#d6e2ec] leading-snug">
            {movie.tagline}
          </p>

          <p className="max-w-xl text-sm sm:text-[15px] leading-relaxed text-[#c9d3dc]">
            {movie.synopsis}
          </p>

          <div className="flex flex-wrap items-center gap-2 text-xs text-[#b9c4cf]">
            <span className="uppercase tracking-[0.12em] text-[10px]">Dir.</span>
            <span className="text-[#f4f7fa] font-medium">{movie.director}</span>
            <span className="text-white/25">·</span>
            {movie.genres.slice(0, 3).map((g) => (
              <span
                key={g}
                className="rounded-full border border-white/15 bg-white/[0.08] px-2.5 py-0.5 text-[10px] uppercase tracking-[0.1em] text-[#e9edf2]"
              >
                {g}
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <MagneticWrap strength={4}>
              <Link
                href={`/movies/${movie.slug}`}
                className="cineva-btn-primary px-7 py-3.5 text-sm"
              >
                <Ticket className="h-4 w-4" />
                <span>Book Tickets</span>
                <ChevronRight className="h-4 w-4" />
              </Link>
            </MagneticWrap>

            <MovieTrailerButton
              trailerUrl={movie.trailerUrl}
              movieTitle={movie.title}
              accentColor={movie.accentColor}
              variant="hero"
              label="Watch Trailer"
            />

            {imdbHref && (
              <a
                href={imdbHref}
                target="_blank"
                rel="noopener noreferrer"
                className="cineva-btn-stage px-5 py-3.5 text-xs uppercase tracking-[0.1em]"
              >
                <span>IMDb {movie.imdbScore.toFixed(1)}</span>
                <ExternalLink className="h-3.5 w-3.5 opacity-80" />
              </a>
            )}

            {movies.length > 1 && (
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={isPlaying ? "Pause showcase" : "Play showcase"}
                className="cineva-btn-stage h-12 w-12 p-0 rounded-full"
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4 ml-0.5" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Selector Strip adapts neatly to --ink at bottom */}
        {movies.length > 1 && (
          <div className="mt-12 flex flex-col gap-3 border-t border-[var(--hairline)] pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {movies.map((m, idx) => {
                const active = idx === activeIndex;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectIndex(idx)}
                    className={`relative inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs transition-colors duration-150 ${
                      active
                        ? "border-[var(--accent)] bg-[var(--surface-1)] text-[var(--text)] font-medium"
                        : "border-[var(--hairline)] bg-[var(--surface-1-glass)] text-[var(--text-muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{
                        backgroundColor: active ? "var(--accent)" : "var(--text-muted)",
                      }}
                    />
                    <span className="max-w-[125px] truncate">{m.title}</span>
                  </button>
                );
              })}
            </div>

            <div className="h-[2px] w-full sm:w-44 overflow-hidden rounded-full bg-[var(--hairline)]">
              <motion.div
                key={`${activeIndex}-${isPlaying}`}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: isPlaying && !reducedMotion ? 1 : 0.35 }}
                transition={{ duration: isPlaying ? 9.5 : 0.25, ease: "linear" }}
                className="h-full w-full origin-left"
                style={{ backgroundColor: "var(--accent)" }}
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
