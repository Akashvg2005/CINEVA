"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Clock, Film, Star } from "lucide-react";
import { formatRuntime } from "@/lib/format";
import type { MovieDTO } from "./HeroTrailer";

interface PosterCarouselProps {
  movies: MovieDTO[];
  focusedMovieId: string;
  onFocusMovie: (movie: MovieDTO) => void;
}

export function PosterCarousel({
  movies,
  focusedMovieId,
  onFocusMovie,
}: PosterCarouselProps) {
  const railRef = useRef<HTMLDivElement>(null);
  const [selectedGenre, setSelectedGenre] = useState<string>("All");

  const genres = useMemo(() => {
    const set = new Set<string>();
    movies.forEach((m) => m.genres.forEach((g) => set.add(g)));
    return ["All", ...Array.from(set)];
  }, [movies]);

  const filteredMovies = useMemo(() => {
    if (selectedGenre === "All") return movies;
    return movies.filter((m) => m.genres.includes(selectedGenre));
  }, [movies, selectedGenre]);

  const scrollByCards = (dir: number) => {
    if (!railRef.current) return;
    railRef.current.scrollBy({ left: dir * 320, behavior: "smooth" });
  };

  return (
    <section className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6">
      {/* Header + Controls */}
      <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.28em] text-zinc-400">
            CINEVA Curated Program
          </p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-white sm:text-4xl">
            Now Playing in 4K & 35mm
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => scrollByCards(-1)}
            aria-label="Scroll carousel left"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-zinc-200 hover:bg-white/15 transition"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByCards(1)}
            aria-label="Scroll carousel right"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-zinc-200 hover:bg-white/15 transition"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Poster Carousel Reel */}
      <div
        ref={railRef}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-6 overflow-x-auto px-4 pb-6 pt-2"
      >
        {movies.map((movie) => {
          const isFocused = movie.id === focusedMovieId;
          return (
            <motion.div
              key={movie.id}
              onMouseEnter={() => onFocusMovie(movie)}
              whileHover={{ y: -8, scale: 1.02 }}
              transition={{ type: "spring", stiffness: 260, damping: 24 }}
              className="group relative w-[220px] shrink-0 snap-start sm:w-[250px]"
            >
              <Link href={`/movies/${movie.slug}`} className="block">
                <div
                  className="relative aspect-[2/3] overflow-hidden rounded-2xl border bg-zinc-950 transition-all duration-500"
                  style={{
                    borderColor: isFocused
                      ? `${movie.accentColor}88`
                      : "rgba(255,255,255,0.1)",
                    boxShadow: isFocused
                      ? `0 22px 55px -16px ${movie.accentColor}66`
                      : "0 12px 30px -15px rgba(0,0,0,0.8)",
                  }}
                >
                  <img
                    src={movie.posterUrl}
                    alt={movie.title}
                    className={`h-full w-full object-cover transition duration-500 group-hover:scale-105 ${
                      isFocused ? "brightness-105" : "brightness-90 group-hover:brightness-105"
                    }`}
                  />
                  <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black via-black/60 to-transparent" />
                  <div className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-mono text-amber-300 backdrop-blur-md">
                    <Star className="h-3 w-3 fill-amber-300" />
                    {movie.imdbScore.toFixed(1)}
                  </div>
                  <div className="absolute top-3 right-3 rounded-full border border-white/20 bg-black/65 px-2 py-0.5 text-[10px] font-mono text-zinc-200 backdrop-blur-md">
                    {movie.rating}
                  </div>
                  <div className="absolute inset-x-0 bottom-0 p-4">
                    <h3 className="font-serif text-xl font-semibold text-white leading-tight">
                      {movie.title}
                    </h3>
                    <div className="mt-1.5 flex items-center gap-2 text-[11px] text-zinc-300">
                      <span>{movie.genres[0]}</span>
                      <span className="text-zinc-600">•</span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatRuntime(movie.durationMinutes)}
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            </motion.div>
          );
        })}
      </div>

      {/* Anamorphic divider */}
      <div className="anamorphic-flare my-12 h-px w-full opacity-55" />

      {/* Genre-filtered All Films Grid */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h3 className="font-serif text-2xl text-white">
          All {movies.length} Screenings
        </h3>
        <div className="flex flex-wrap gap-2">
          {genres.map((genre) => (
            <button
              key={genre}
              type="button"
              onClick={() => setSelectedGenre(genre)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                selectedGenre === genre
                  ? "bg-white text-black"
                  : "border border-white/15 bg-white/5 text-zinc-300 hover:bg-white/10"
              }`}
            >
              {genre}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-5">
        {filteredMovies.map((movie, idx) => (
          <motion.div
            key={movie.id}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.4, delay: (idx % 5) * 0.05 }}
          >
            <Link
              href={`/movies/${movie.slug}`}
              onMouseEnter={() => onFocusMovie(movie)}
              className="group block rounded-2xl border border-white/10 bg-white/[0.03] p-3 transition hover:border-white/25 hover:bg-white/[0.06]"
            >
              <div className="relative aspect-[2/3] overflow-hidden rounded-xl">
                <img
                  src={movie.posterUrl}
                  alt={movie.title}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
              </div>
              <div className="mt-3 space-y-1">
                <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                  <span>{movie.genres.slice(0, 2).join(" / ")}</span>
                  <span style={{ color: movie.accentColor }}>{movie.rating}</span>
                </div>
                <h4 className="font-serif text-lg font-semibold text-white group-hover:text-amber-200 transition truncate">
                  {movie.title}
                </h4>
                <p className="text-xs text-zinc-400 line-clamp-2">
                  {movie.tagline}
                </p>
                <div className="pt-2 flex items-center gap-1.5 text-xs font-medium text-zinc-200">
                  <Film className="h-3.5 w-3.5" style={{ color: movie.accentColor }} />
                  <span>Showtimes</span>
                </div>
              </div>
            </Link>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
