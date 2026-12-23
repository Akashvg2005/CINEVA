"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import {
  ChevronRight,
  Clock,
  ExternalLink,
  Pause,
  Play,
  Star,
  Ticket,
} from "lucide-react";
import { formatRuntime } from "@/lib/format";
import { parseTrailerUrl, resolveMovieImdbUrl } from "@/lib/media-links";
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

interface HeroTrailerProps {
  movies: MovieDTO[];
  activeIndex: number;
  onSelectIndex: (index: number) => void;
}

export function HeroTrailer({
  movies,
  activeIndex,
  onSelectIndex,
}: HeroTrailerProps) {
  const movie = movies[activeIndex] ?? movies[0];
  const stageRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  const { reducedMotion } = useMotionPreference();
  const [isPlaying, setIsPlaying] = useState(true);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const isPlayingRef = useRef(isPlaying);
  const onSelectIndexRef = useRef(onSelectIndex);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    onSelectIndexRef.current = onSelectIndex;
  }, [onSelectIndex]);

  const parsedTrailer = parseTrailerUrl(movie?.trailerUrl);
  const isDirectVideo = parsedTrailer.kind === "video";
  const imdbHref = movie ? resolveMovieImdbUrl(movie) : null;

  useEffect(() => {
    if (!movie || !cameraRef.current) return;

    tlRef.current?.kill();

    if (reducedMotion || movies.length <= 1) {
      gsap.set(cameraRef.current, { scale: 1, x: 0, y: 0 });
      if (progressBarRef.current) {
        gsap.set(progressBarRef.current, { scaleX: 1 });
      }
      return;
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        repeat: -1,
        onRepeat: () => {
          onSelectIndexRef.current((activeIndex + 1) % movies.length);
        },
      });

      gsap.set(cameraRef.current, { scale: 1.02, x: 0, y: 0 });
      if (progressBarRef.current) {
        gsap.set(progressBarRef.current, {
          scaleX: 0,
          transformOrigin: "left center",
        });
      }

      tl.to(
        cameraRef.current,
        {
          scale: 1.07,
          x: -8,
          y: -3,
          duration: 10,
          ease: "sine.inOut",
        },
        0
      ).to(
        progressBarRef.current,
        { scaleX: 1, duration: 10, ease: "none" },
        0
      );

      if (!isPlayingRef.current) tl.pause();
      tlRef.current = tl;
    }, stageRef);

    return () => ctx.revert();
  }, [activeIndex, movie, movies.length, reducedMotion]);

  useEffect(() => {
    if (!tlRef.current) return;
    if (isPlaying) tlRef.current.play();
    else tlRef.current.pause();
  }, [isPlaying]);

  if (!movie) return null;

  return (
    <section ref={stageRef} className="mx-auto max-w-7xl px-4 pt-24 pb-8 sm:px-6">
      {/* Framed Editorial Cinema Viewport sitting on Frost White Canvas */}
      <div className="relative overflow-hidden rounded-[2rem] border border-white/90 bg-slate-900 shadow-[0_32px_70px_-30px_rgba(15,23,42,0.34),0_0_0_1px_rgba(15,23,42,0.06)]">
        {/* Background Still / Video */}
        <div
          ref={cameraRef}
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
              className="h-full w-full object-cover"
            />
          ) : (
            <img
              src={movie.backdropUrl}
              alt={`${movie.title} theatrical frame`}
              fetchPriority="high"
              decoding="sync"
              className="h-full w-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/88 via-slate-950/58 to-slate-950/18" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/88 via-transparent to-slate-950/20" />
        </div>

        {/* Content Grid */}
        <div className="relative z-10 grid min-h-[500px] sm:min-h-[540px] grid-cols-1 items-end gap-8 p-6 sm:p-10 lg:grid-cols-[1fr_220px] lg:p-12">
          <div className="max-w-2xl space-y-5">
            {/* Clean Metadata Row */}
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em]">
              <span className="inline-flex items-center rounded-full border border-sky-300/50 bg-sky-500/80 px-3 py-1 font-semibold text-white backdrop-blur-md">
                Now Showing
              </span>
              <span className="rounded-full border border-white/25 bg-white/15 px-2.5 py-1 text-white backdrop-blur-md">
                {movie.rating}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/12 px-2.5 py-1 text-white/95 backdrop-blur-md">
                <Clock className="h-3 w-3 text-sky-200" />
                {formatRuntime(movie.durationMinutes)}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/12 px-2.5 py-1 text-white backdrop-blur-md">
                <Star className="h-3 w-3 fill-sky-300 text-sky-300" />
                IMDb {movie.imdbScore.toFixed(1)}
              </span>
            </div>

            <h1 className="font-serif text-4xl font-semibold tracking-tight text-white sm:text-6xl leading-[1.02]">
              {movie.title}
            </h1>

            <p className="text-base font-medium text-sky-200 sm:text-lg">
              {movie.tagline}
            </p>

            <p className="max-w-xl text-sm leading-relaxed text-slate-200/90 sm:text-[15px]">
              {movie.synopsis}
            </p>

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-200/85">
              <span className="text-slate-300/80">Directed by</span>
              <span className="font-semibold text-white">{movie.director}</span>
              <span className="text-white/30">•</span>
              {movie.genres.slice(0, 3).map((g) => (
                <span
                  key={g}
                  className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] text-white backdrop-blur-md"
                >
                  {g}
                </span>
              ))}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href={`/movies/${movie.slug}`}
                className="cineva-btn-primary px-7 py-3 text-sm"
              >
                <Ticket className="h-4 w-4" />
                <span>Book Tickets</span>
                <ChevronRight className="h-4 w-4" />
              </Link>

              <MovieTrailerButton
                trailerUrl={movie.trailerUrl}
                movieTitle={movie.title}
                accentColor="#38bdf8"
                variant="hero"
                label="Watch Trailer"
              />

              {imdbHref && (
                <a
                  href={imdbHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cineva-btn-glass-dark px-5 py-3 text-sm"
                >
                  <span className="font-mono text-[10px] font-bold tracking-wider text-sky-200">
                    IMDb
                  </span>
                  <span>{movie.imdbScore.toFixed(1)}</span>
                  <ExternalLink className="h-3.5 w-3.5 opacity-80" />
                </a>
              )}

              {movies.length > 1 && (
                <button
                  type="button"
                  onClick={() => setIsPlaying((prev) => !prev)}
                  aria-label={isPlaying ? "Pause showcase" : "Play showcase"}
                  className="cineva-btn-glass-dark h-11 w-11 p-0"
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

          {/* Right Poster Thumbnail */}
          <Link
            href={`/movies/${movie.slug}`}
            className="hidden lg:block group overflow-hidden rounded-2xl border border-white/40 bg-slate-900 shadow-2xl transition duration-300 hover:-translate-y-1"
          >
            <img
              src={movie.posterUrl}
              alt={movie.title}
              className="aspect-[2/3] w-full object-cover transition duration-500 group-hover:scale-105"
            />
          </Link>
        </div>
      </div>

      {/* Clean Frosted Spotlight Selector Strip Underneath */}
      {movies.length > 1 && (
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {movies.map((m, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectIndex(idx)}
                  className={`cineva-glass-interactive inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs backdrop-blur-md ${
                    active
                      ? "border-sky-500/45 bg-white/95 text-sky-800 font-semibold shadow-[0_4px_14px_-6px_rgba(2,132,199,0.35)]"
                      : "border-slate-900/[0.08] bg-white/55 text-slate-600 hover:bg-white/90 hover:text-slate-900"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      active ? "bg-sky-500" : "bg-slate-400"
                    }`}
                  />
                  <span className="max-w-[130px] truncate">{m.title}</span>
                </button>
              );
            })}
          </div>

          <div className="h-1 w-full overflow-hidden rounded-full bg-sky-200/60 sm:w-44">
            <div
              ref={progressBarRef}
              className="h-full w-full rounded-full bg-sky-600"
            />
          </div>
        </div>
      )}
    </section>
  );
}
