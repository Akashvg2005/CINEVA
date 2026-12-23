"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Film,
  Play,
  Search,
  Star,
  X,
} from "lucide-react";
import { formatRuntime } from "@/lib/format";
import { parseTrailerUrl } from "@/lib/media-links";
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
  const [query, setQuery] = useState("");

  const genres = useMemo(() => {
    const set = new Set<string>();
    movies.forEach((m) => m.genres.forEach((g) => set.add(g)));
    return ["All", ...Array.from(set).slice(0, 10)];
  }, [movies]);

  const filteredMovies = useMemo(() => {
    const q = query.trim().toLowerCase();
    return movies.filter((m) => {
      if (selectedGenre !== "All" && !m.genres.includes(selectedGenre)) {
        return false;
      }
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.director.toLowerCase().includes(q) ||
        m.genres.some((g) => g.toLowerCase().includes(q))
      );
    });
  }, [movies, selectedGenre, query]);

  const scrollByCards = (dir: number) => {
    if (!railRef.current) return;
    railRef.current.scrollBy({ left: dir * 320, behavior: "smooth" });
  };

  return (
    <section className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6">
      {/* Spotlight Reel Header */}
      <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-amber-300/80">
            CINEVA Program
          </p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-white sm:text-4xl">
            In Theaters This Week
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => scrollByCards(-1)}
            aria-label="Scroll carousel left"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/12 bg-white/[0.04] text-zinc-200 hover:bg-white/12 transition"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByCards(1)}
            aria-label="Scroll carousel right"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/12 bg-white/[0.04] text-zinc-200 hover:bg-white/12 transition"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Horizontal Poster Reel */}
      <div
        ref={railRef}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-6 pt-1"
      >
        {movies.map((movie) => {
          const isFocused = movie.id === focusedMovieId;
          const hasTrailer = parseTrailerUrl(movie.trailerUrl).kind !== "none";
          return (
            <motion.div
              key={movie.id}
              onMouseEnter={() => onFocusMovie(movie)}
              whileHover={{ y: -6 }}
              transition={{ type: "spring", stiffness: 300, damping: 26 }}
              className="group relative w-[205px] shrink-0 snap-start sm:w-[235px]"
            >
              <Link href={`/movies/${movie.slug}`} className="block space-y-2.5">
                <div
                  className="relative aspect-[2/3] overflow-hidden rounded-2xl border bg-[#0d0d13] transition-all duration-300"
                  style={{
                    borderColor: isFocused
                      ? `${movie.accentColor}77`
                      : "rgba(255,255,255,0.08)",
                    boxShadow: isFocused
                      ? `0 22px 48px -18px ${movie.accentColor}55`
                      : "0 14px 32px -18px rgba(0,0,0,0.85)",
                  }}
                >
                  <img
                    src={movie.posterUrl}
                    alt={movie.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />

                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-0.5 text-[10px] font-mono text-[#f5c518] backdrop-blur-md border border-[#f5c518]/25">
                    <Star className="h-2.5 w-2.5 fill-[#f5c518]" />
                    {movie.imdbScore.toFixed(1)}
                  </div>

                  {hasTrailer && (
                    <div className="absolute top-2.5 right-2.5 flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-mono text-white backdrop-blur-md border border-white/15">
                      <Play className="h-2.5 w-2.5 fill-current" style={{ color: movie.accentColor }} />
                      Trailer
                    </div>
                  )}

                  <div className="absolute inset-x-0 bottom-0 p-3.5">
                    <h3 className="font-serif text-lg font-semibold text-white leading-tight truncate">
                      {movie.title}
                    </h3>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-zinc-300">
                      <span>{movie.rating}</span>
                      <span className="text-zinc-600">•</span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3 text-zinc-400" />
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

      {/* Divider */}
      <div className="anamorphic-flare my-12 h-px w-full opacity-40" />

      {/* Search & Genre Explorer */}
      <div className="mb-8 space-y-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="font-serif text-2xl font-semibold text-white sm:text-3xl">
              Explore Full Program
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Showing {filteredMovies.length} of {movies.length} screenings
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, director, genre..."
              className="cineva-input w-full rounded-full py-2 pl-9 pr-8 text-xs"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {genres.map((genre) => (
            <button
              key={genre}
              type="button"
              onClick={() => setSelectedGenre(genre)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                selectedGenre === genre
                  ? "bg-white text-black"
                  : "border border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/25 hover:text-white"
              }`}
            >
              {genre}
            </button>
          ))}
        </div>
      </div>

      {/* Movie Grid */}
      {filteredMovies.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/12 p-12 text-center space-y-2">
          <p className="font-serif text-xl text-white">No matching films</p>
          <p className="text-xs text-zinc-400">
            Try clearing your search or choosing a different genre.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-5">
          {filteredMovies.map((movie, idx) => {
            const hasTrailer = parseTrailerUrl(movie.trailerUrl).kind !== "none";
            return (
              <motion.div
                key={movie.id}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.3, delay: (idx % 5) * 0.03 }}
              >
                <Link
                  href={`/movies/${movie.slug}`}
                  onMouseEnter={() => onFocusMovie(movie)}
                  className="group flex h-full flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0d0d13] transition hover:border-white/20 hover:-translate-y-1"
                >
                  <div className="relative aspect-[2/3] overflow-hidden bg-zinc-950">
                    <img
                      src={movie.posterUrl}
                      alt={movie.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-mono text-[#f5c518] backdrop-blur-md">
                      <Star className="h-2.5 w-2.5 fill-[#f5c518]" />
                      {movie.imdbScore.toFixed(1)}
                    </span>
                    {hasTrailer && (
                      <span className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/75 text-white backdrop-blur-md border border-white/15">
                        <Play className="h-3 w-3 fill-current ml-0.5" style={{ color: movie.accentColor }} />
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500">
                      <span className="truncate">{movie.genres[0]}</span>
                      <span style={{ color: movie.accentColor }}>{movie.rating}</span>
                    </div>
                    <h4 className="font-serif text-base font-semibold text-white group-hover:text-amber-200 transition line-clamp-1">
                      {movie.title}
                    </h4>
                    <p className="text-[11px] text-zinc-400 line-clamp-2 flex-1">
                      {movie.tagline}
                    </p>
                    <div className="pt-2 flex items-center justify-between border-t border-white/[0.06] text-[11px] font-medium text-zinc-300">
                      <span className="inline-flex items-center gap-1">
                        <Film className="h-3 w-3" style={{ color: movie.accentColor }} />
                        Book
                      </span>
                      <span className="text-zinc-500 font-mono text-[10px]">
                        {formatRuntime(movie.durationMinutes)}
                      </span>
                    </div>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      )}
    </section>
  );
}
