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
          scale: 1.08,
          x: -10,
          y: -4,
          duration: 10,
          ease: "sine.inOut",
        },
        0
      ).to(
        progressBarRef.current,
        { scaleX: 1, duration: 10, ease: "none" },
        0
      );

      if (!isPlayingRef.current) {
        tl.pause();
      }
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
    <section
      ref={stageRef}
      className="relative min-h-[86vh] w-full overflow-hidden pt-20"
    >
      {/* Backdrop Plane */}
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
            className="h-full w-full object-cover opacity-80"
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

        {/* Color-graded cinema scrims */}
        <div
          className="absolute inset-0 transition-colors duration-700"
          style={{
            background: `radial-gradient(ellipse 65% 55% at 74% 38%, ${movie.accentColor}30 0%, ${movie.secondaryColor}28 45%, transparent 78%)`,
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#06060b]/92 via-[#06060b]/68 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#06060b] via-transparent to-[#06060b]/40" />
      </div>

      {/* Main Content */}
      <div className="relative z-10 mx-auto flex min-h-[calc(84vh-5rem)] max-w-7xl flex-col justify-end px-4 pb-12 sm:px-6 lg:pb-16">
        <div className="grid grid-cols-1 items-end gap-10 lg:grid-cols-[1fr_250px] xl:grid-cols-[1fr_275px]">
          {/* Left Copy Column */}
          <div className="max-w-2xl space-y-5">
            {/* Editorial Metadata Badges */}
            <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-mono uppercase tracking-[0.18em]">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold text-black"
                style={{ backgroundColor: movie.accentColor }}
              >
                Now Playing
              </span>

              <span className="rounded-full border border-white/15 bg-black/45 px-2.5 py-1 text-zinc-200 backdrop-blur-md">
                {movie.rating}
              </span>

              <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/35 px-2.5 py-1 text-zinc-300 backdrop-blur-md">
                <Clock className="h-3 w-3 text-zinc-400" />
                {formatRuntime(movie.durationMinutes)}
              </span>

              {imdbHref ? (
                <a
                  href={imdbHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#f5c518]/40 bg-[#f5c518]/12 px-3 py-1 text-[#f5c518] backdrop-blur-md hover:bg-[#f5c518]/22 transition"
                >
                  <Star className="h-3 w-3 fill-[#f5c518]" />
                  <span>IMDb {movie.imdbScore.toFixed(1)}</span>
                  <ExternalLink className="h-2.5 w-2.5 opacity-80" />
                </a>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/30 bg-amber-400/10 px-3 py-1 text-amber-300 backdrop-blur-md">
                  <Star className="h-3 w-3 fill-amber-300" />
                  IMDb {movie.imdbScore.toFixed(1)}
                </span>
              )}
            </div>

            <h1 className="font-serif text-5xl font-semibold tracking-tight text-white sm:text-6xl lg:text-7xl leading-[0.98]">
              {movie.title}
            </h1>

            <p
              className="text-base sm:text-lg font-medium tracking-wide"
              style={{ color: movie.accentColor }}
            >
              {movie.tagline}
            </p>

            <p className="max-w-xl text-sm leading-relaxed text-zinc-300/90 sm:text-[15px]">
              {movie.synopsis}
            </p>

            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
              <span className="text-zinc-500">Dir.</span>
              <span className="font-medium text-zinc-200">{movie.director}</span>
              <span className="text-zinc-700">•</span>
              {movie.genres.slice(0, 3).map((g) => (
                <span
                  key={g}
                  className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-zinc-300"
                >
                  {g}
                </span>
              ))}
            </div>

            {/* CTAs */}
            <div className="flex flex-wrap items-center gap-3.5 pt-3">
              <Link
                href={`/movies/${movie.slug}`}
                className="cineva-btn-primary px-8 py-4 text-sm"
              >
                <Ticket className="h-4 w-4" />
                <span>Book Tickets</span>
                <ChevronRight className="h-4 w-4" />
              </Link>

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
                  className="cineva-btn-imdb px-5 py-3.5 text-sm"
                >
                  <span className="rounded bg-[#f5c518] px-1.5 py-0.5 font-mono text-[10px] font-bold text-black leading-none">
                    IMDb
                  </span>
                  <span>{movie.imdbScore.toFixed(1)}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}

              {movies.length > 1 && (
                <button
                  type="button"
                  onClick={() => setIsPlaying((prev) => !prev)}
                  aria-label={isPlaying ? "Pause showcase reel" : "Resume showcase reel"}
                  className="cineva-btn-glass h-12 w-12 p-0"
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

          {/* Right Floating Poster Card (Desktop) */}
          <Link
            href={`/movies/${movie.slug}`}
            className="hidden lg:block group relative overflow-hidden rounded-2xl border bg-zinc-950 shadow-2xl transition duration-500 hover:-translate-y-1.5"
            style={{
              borderColor: `${movie.accentColor}55`,
              boxShadow: `0 30px 70px -20px ${movie.accentColor}44`,
            }}
          >
            <img
              src={movie.posterUrl}
              alt={movie.title}
              className="aspect-[2/3] w-full object-cover transition duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 transition group-hover:opacity-100 flex items-end p-4">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                Explore Showtimes <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </Link>
        </div>

        {/* Selector Strip */}
        {movies.length > 1 && (
          <div className="mt-10 flex flex-col gap-3 border-t border-white/[0.08] pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {movies.map((m, idx) => {
                const active = idx === activeIndex;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectIndex(idx)}
                    aria-label={`Spotlight ${m.title}`}
                    className={`cineva-jelly flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs backdrop-blur-xl ${
                      active
                        ? "border-white/40 bg-white/20 text-white font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
                        : "border-white/12 bg-white/[0.04] text-zinc-300 hover:border-white/30 hover:bg-white/[0.12] hover:text-white"
                    }`}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: m.accentColor }}
                    />
                    <span className="max-w-[120px] truncate">{m.title}</span>
                  </button>
                );
              })}
            </div>

            <div className="h-0.5 w-full overflow-hidden rounded-full bg-white/10 sm:w-44">
              <div
                ref={progressBarRef}
                className="h-full w-full"
                style={{ backgroundColor: movie.accentColor }}
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
