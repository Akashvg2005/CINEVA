"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ChevronRight, Clock, Film, Pause, Play, Sparkles, Star } from "lucide-react";
import { formatRuntime } from "@/lib/format";
import { useMotionPreference } from "./MotionPreferenceProvider";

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
  const foregroundBokehRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  const { reducedMotion } = useMotionPreference();
  const [isPlaying, setIsPlaying] = useState(true);
  const [showYoutubeEmbed, setShowYoutubeEmbed] = useState(false);
  const [reelChapter, setReelChapter] = useState<"ACT I" | "ACT II" | "TITLE">("ACT I");
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const isPlayingRef = useRef(isPlaying);
  const onSelectIndexRef = useRef(onSelectIndex);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    onSelectIndexRef.current = onSelectIndex;
  }, [onSelectIndex]);

  const isRealVideo =
    movie?.trailerUrl.endsWith(".mp4") ||
    movie?.trailerUrl.endsWith(".webm") ||
    movie?.trailerUrl.endsWith(".m4v");
  const ytKey = movie?.trailerUrl.startsWith("youtube://")
    ? movie.trailerUrl.replace("youtube://", "")
    : null;

  useEffect(() => {
    if (!movie || !cameraRef.current || !contentRef.current) return;

    tlRef.current?.kill();

    if (reducedMotion) {
      gsap.set(cameraRef.current, { scale: 1, x: 0, y: 0, filter: "blur(0px)" });
      gsap.set(contentRef.current, { opacity: 1, y: 0 });
      if (foregroundBokehRef.current) {
        gsap.set(foregroundBokehRef.current, { x: 0, y: 0 });
      }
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

      // Keep hero headline & backdrop visible immediately for mobile LCP < 2.5s
      gsap.set(cameraRef.current, { scale: 1.02, x: 0, y: 0, filter: "blur(0px)" });
      gsap.set(contentRef.current, { opacity: 1, y: 0 });
      if (progressBarRef.current) {
        gsap.set(progressBarRef.current, { scaleX: 0, transformOrigin: "left center" });
      }

      // Film-style camera slow anamorphic push-in & lateral dolly
      tl.call(() => setReelChapter("ACT I"), [], 0)
        .to(cameraRef.current, {
          scale: 1.06,
          x: -10,
          y: 4,
          duration: 3.4,
          ease: "sine.inOut",
        })
        .to(
          progressBarRef.current,
          { scaleX: 1, duration: 11, ease: "none" },
          0
        )
        // Scene II: Slow lateral dolly & subtle foreground bokeh drift
        .call(() => setReelChapter("ACT II"), [], 3.8)
        .to(
          cameraRef.current,
          {
            scale: 1.09,
            x: 16,
            y: -6,
            duration: 4.0,
            ease: "sine.inOut",
          },
          3.5
        )
        .to(
          foregroundBokehRef.current,
          {
            x: -32,
            y: 10,
            duration: 7.5,
            ease: "sine.inOut",
          },
          1.0
        )
        // Scene III: Title card hold before cut
        .call(() => setReelChapter("TITLE"), [], 7.8)
        .to(
          cameraRef.current,
          {
            scale: 1.12,
            duration: 2.6,
            ease: "power2.in",
          },
          8.2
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
    if (isPlaying) {
      tlRef.current.play();
    } else {
      tlRef.current.pause();
    }
  }, [isPlaying]);

  if (!movie) return null;

  return (
    <section
      ref={stageRef}
      className="relative min-h-[88vh] w-full overflow-hidden bg-[#050508] pt-16"
    >
      {/* Top & bottom subtle 2.39:1 cinema letterbox bars */}
      <div className="pointer-events-none absolute top-16 inset-x-0 z-20 h-4 bg-gradient-to-b from-black to-transparent" />
      <div className="pointer-events-none absolute bottom-0 inset-x-0 z-20 h-32 bg-gradient-to-t from-[#060609] via-[#060609]/85 to-transparent" />

      {/* Camera plane (backdrop or real video trailer) */}
      <div
        ref={cameraRef}
        className="absolute inset-0 z-0 will-change-transform"
      >
        {showYoutubeEmbed && ytKey ? (
          <iframe
            src={`https://www.youtube.com/embed/${ytKey}?autoplay=1&mute=1&controls=0&loop=1&playlist=${ytKey}&rel=0`}
            title={`${movie.title} Trailer`}
            allow="autoplay; encrypted-media"
            className="h-full w-full scale-110 pointer-events-none opacity-85"
          />
        ) : isRealVideo ? (
          <video
            src={movie.trailerUrl}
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
            className="h-full w-full object-cover opacity-90"
          />
        )}

        {/* Poster-graded color wash */}
        <div
          className="absolute inset-0 mix-blend-screen opacity-35 transition-colors duration-1000"
          style={{
            background: `radial-gradient(circle at 68% 42%, ${movie.accentColor}66 0%, ${movie.secondaryColor}44 45%, transparent 78%)`,
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#060609] via-[#060609]/70 to-transparent" />
      </div>

      {/* Shallow depth-of-field foreground bokeh layer */}
      <div
        ref={foregroundBokehRef}
        className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
      >
        <div
          className="absolute -right-16 top-1/4 h-72 w-72 rounded-full blur-[90px] opacity-30 transition-colors duration-1000"
          style={{ backgroundColor: movie.accentColor }}
        />
        <div
          className="absolute left-1/3 bottom-12 h-56 w-56 rounded-full blur-[100px] opacity-25 transition-colors duration-1000"
          style={{ backgroundColor: movie.secondaryColor }}
        />
      </div>

      {/* Hero Foreground Content */}
      <div className="relative z-20 mx-auto flex min-h-[calc(88vh-4rem)] max-w-7xl flex-col justify-end px-4 pb-16 sm:px-6 lg:pb-20">
        <div ref={contentRef} className="max-w-2xl space-y-5">
          {/* Reel telemetry badge */}
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono uppercase tracking-[0.22em]">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 backdrop-blur-md"
              style={{
                borderColor: `${movie.accentColor}55`,
                backgroundColor: `${movie.accentColor}18`,
                color: movie.accentColor,
              }}
            >
              <Sparkles className="h-3 w-3" />
              Featured Trailer • {reelChapter}
            </span>
            <span className="rounded-full border border-white/15 bg-black/40 px-2.5 py-1 text-zinc-300">
              {movie.rating}
            </span>
            <span className="flex items-center gap-1 text-zinc-300">
              <Clock className="h-3.5 w-3.5 text-zinc-400" />
              {formatRuntime(movie.durationMinutes)}
            </span>
            <span className="flex items-center gap-1 text-amber-300">
              <Star className="h-3.5 w-3.5 fill-amber-300" />
              {movie.imdbScore.toFixed(1)}
            </span>
          </div>

          <h1 className="font-serif text-5xl font-semibold tracking-tight text-white sm:text-7xl leading-[0.98]">
            {movie.title}
          </h1>

          <p
            className="text-base sm:text-lg font-medium tracking-wide"
            style={{ color: movie.accentColor }}
          >
            {movie.tagline}
          </p>

          <p className="max-w-xl text-sm sm:text-base leading-relaxed text-zinc-300/90">
            {movie.synopsis}
          </p>

          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
            <span className="font-mono uppercase tracking-wider text-zinc-500">
              Directed by
            </span>
            <span className="text-zinc-200 font-medium">{movie.director}</span>
            <span className="text-zinc-700">•</span>
            {movie.genres.map((g) => (
              <span
                key={g}
                className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-zinc-300"
              >
                {g}
              </span>
            ))}
          </div>

          {/* Primary CTAs */}
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Link
              href={`/movies/${movie.slug}`}
              className="group inline-flex items-center gap-2.5 rounded-full px-7 py-3.5 text-sm font-semibold text-black shadow-2xl transition hover:scale-[1.02]"
              style={{
                backgroundColor: movie.accentColor,
                boxShadow: `0 12px 40px -10px ${movie.accentColor}99`,
              }}
            >
              <Film className="h-4 w-4" />
              <span>Book Tickets & Showtimes</span>
              <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>

            {ytKey && (
              <button
                type="button"
                onClick={() => setShowYoutubeEmbed((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-400/15 px-5 py-3.5 text-xs font-mono uppercase tracking-widest text-amber-200 backdrop-blur-md hover:bg-amber-400/25 transition"
              >
                <Play className="h-3.5 w-3.5" />
                {showYoutubeEmbed ? "Backdrop View" : "Play Live Trailer"}
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsPlaying((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/50 px-5 py-3.5 text-xs font-mono uppercase tracking-widest text-zinc-200 backdrop-blur-md hover:bg-white/10 transition"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" /> Pause Reel
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" /> Resume Reel
                </>
              )}
            </button>
          </div>
        </div>

        {/* Trailer Selector Strip & Progress */}
        <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            {movies.map((m, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setShowYoutubeEmbed(false);
                    onSelectIndex(idx);
                  }}
                  aria-label={`Preview ${m.title}`}
                  className={`group flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition ${
                    active
                      ? "border-white/40 bg-white/15 text-white"
                      : "border-white/10 bg-black/40 text-zinc-400 hover:border-white/25 hover:text-zinc-200"
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: m.accentColor }}
                  />
                  <span className="hidden md:inline max-w-[110px] truncate">
                    {m.title}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="h-0.5 w-full sm:w-48 overflow-hidden rounded-full bg-white/15">
            <div
              ref={progressBarRef}
              className="h-full w-full"
              style={{ backgroundColor: movie.accentColor }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
