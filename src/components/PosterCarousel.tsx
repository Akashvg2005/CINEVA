"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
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
    <section className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.26em] text-sky-700">
            Curated Program
          </p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-slate-900 sm:text-4xl">
            In Theaters This Week
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => scrollByCards(-1)}
            aria-label="Scroll carousel left"
            className="cineva-btn-glass h-9 w-9 p-0"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByCards(1)}
            aria-label="Scroll carousel right"
            className="cineva-btn-glass h-9 w-9 p-0"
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
            <Link
              key={movie.id}
              href={`/movies/${movie.slug}`}
              onMouseEnter={() => onFocusMovie(movie)}
              className="cineva-glass-interactive group w-[205px] shrink-0 snap-start sm:w-[232px] block"
            >
              <div
                className={`relative aspect-[2/3] overflow-hidden rounded-2xl border bg-slate-900 transition-all duration-200 ${
                  isFocused
                    ? "border-sky-500/60 shadow-[0_22px_40px_-20px_rgba(2,132,199,0.42)]"
                    : "border-white/90 shadow-[0_14px_30px_-18px_rgba(15,23,42,0.28)]"
                }`}
              >
                <img
                  src={movie.posterUrl}
                  alt={movie.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />

                <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full border border-white/30 bg-white/85 px-2.5 py-0.5 text-[10px] font-mono font-semibold text-slate-900 backdrop-blur-md">
                  <Star className="h-2.5 w-2.5 fill-sky-500 text-sky-500" />
                  {movie.imdbScore.toFixed(1)}
                </div>

                {hasTrailer && (
                  <div className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full border border-white/30 bg-slate-950/65 px-2 py-0.5 text-[10px] font-mono text-white backdrop-blur-md">
                    <Play className="h-2.5 w-2.5 fill-current text-sky-300" />
                    Trailer
                  </div>
                )}

                <div className="absolute inset-x-0 bottom-0 p-3.5">
                  <h3 className="font-serif text-lg font-semibold text-white leading-tight truncate">
                    {movie.title}
                  </h3>
                  <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-200/90">
                    <span>{movie.rating}</span>
                    <span className="text-white/40">•</span>
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3 text-sky-200" />
                      {formatRuntime(movie.durationMinutes)}
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="ice-divider my-10 w-full" />

      {/* Search & Genre Filters */}
      <div className="mb-8 space-y-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="font-serif text-2xl font-semibold text-slate-900 sm:text-3xl">
              Explore Full Program
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Showing {filteredMovies.length} of {movies.length} screenings
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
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
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-800"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {genres.map((genre) => {
            const active = selectedGenre === genre;
            return (
              <button
                key={genre}
                type="button"
                onClick={() => setSelectedGenre(genre)}
                className={`cineva-glass-interactive rounded-full border px-4 py-1.5 text-xs font-medium backdrop-blur-md ${
                  active
                    ? "border-sky-600/60 bg-sky-600 text-white shadow-[0_6px_16px_-8px_rgba(2,132,199,0.55)]"
                    : "border-slate-900/[0.09] bg-white/65 text-slate-600 hover:border-sky-400/40 hover:bg-white/95 hover:text-slate-900"
                }`}
              >
                {genre}
              </button>
            );
          })}
        </div>
      </div>

      {/* Movie Grid */}
      {filteredMovies.length === 0 ? (
        <div className="cineva-panel rounded-3xl p-12 text-center space-y-2">
          <p className="font-serif text-2xl text-slate-900">No matching films</p>
          <p className="text-xs text-slate-500">
            Try clearing your search or selecting a different genre.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-5">
          {filteredMovies.map((movie) => {
            const hasTrailer = parseTrailerUrl(movie.trailerUrl).kind !== "none";
            return (
              <Link
                key={movie.id}
                href={`/movies/${movie.slug}`}
                onMouseEnter={() => onFocusMovie(movie)}
                className="cineva-panel cineva-glass-interactive group flex h-full flex-col overflow-hidden rounded-2xl"
              >
                <div className="relative aspect-[2/3] overflow-hidden bg-slate-900">
                  <img
                    src={movie.posterUrl}
                    alt={movie.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-mono font-semibold text-slate-900 backdrop-blur-md">
                    <Star className="h-2.5 w-2.5 fill-sky-500 text-sky-500" />
                    {movie.imdbScore.toFixed(1)}
                  </span>
                  {hasTrailer && (
                    <span className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-full border border-white/40 bg-slate-950/65 text-white backdrop-blur-md">
                      <Play className="h-3 w-3 fill-current ml-0.5 text-sky-200" />
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                    <span className="truncate">{movie.genres[0]}</span>
                    <span className="font-semibold text-sky-700">{movie.rating}</span>
                  </div>
                  <h4 className="font-serif text-base font-semibold text-slate-900 group-hover:text-sky-700 transition line-clamp-1">
                    {movie.title}
                  </h4>
                  <p className="text-[11px] text-slate-500 line-clamp-2 flex-1">
                    {movie.tagline}
                  </p>
                  <div className="pt-2 flex items-center justify-between border-t border-slate-900/[0.06] text-[11px] font-medium text-slate-700">
                    <span className="inline-flex items-center gap-1 text-sky-700">
                      <Film className="h-3 w-3" />
                      Showtimes
                    </span>
                    <span className="text-slate-500 font-mono text-[10px]">
                      {formatRuntime(movie.durationMinutes)}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
