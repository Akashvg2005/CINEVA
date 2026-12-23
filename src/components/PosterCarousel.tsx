"use client";

import { useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { EASE_OUT, UI_SPRING } from "@/lib/motion";
import { MovieCard } from "./MovieCard";
import type { MovieDTO } from "./HeroTrailer";

export function PosterCarousel({
  movies,
  focusedMovieId,
  onFocusMovie,
}: {
  movies: MovieDTO[];
  focusedMovieId: string;
  onFocusMovie: (movie: MovieDTO) => void;
}) {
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
    railRef.current?.scrollBy({ left: dir * 320, behavior: "smooth" });
  };

  return (
    <section className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6">
      {/* Section heading with left-to-right accent line */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.5, ease: EASE_OUT }}
          className="space-y-2"
        >
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#a39e95]">
            CINEVA Program
          </p>
          <h2 className="font-serif text-3xl sm:text-5xl font-medium tracking-[-0.02em] text-[#f3eee6]">
            In Theaters This Week
          </h2>
          <motion.div
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.7, ease: EASE_OUT, delay: 0.12 }}
            className="h-[1.5px] w-20 origin-left"
            style={{ backgroundColor: "var(--cineva-accent)" }}
          />
        </motion.div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => scrollByCards(-1)}
            aria-label="Scroll carousel left"
            className="cineva-btn-glass h-10 w-10 p-0 rounded-full"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByCards(1)}
            aria-label="Scroll carousel right"
            className="cineva-btn-glass h-10 w-10 p-0 rounded-full"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Horizontal snap-scroll poster row */}
      <div
        ref={railRef}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-6 overflow-x-auto px-4 pb-6 pt-2"
      >
        {movies.map((movie, idx) => (
          <motion.div
            key={movie.id}
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.4, ease: EASE_OUT, delay: Math.min(idx, 5) * 0.06 }}
            className="w-[210px] shrink-0 snap-start sm:w-[238px]"
          >
            <MovieCard
              movie={movie}
              isFocused={movie.id === focusedMovieId}
              onFocus={() => onFocusMovie(movie)}
            />
          </motion.div>
        ))}
      </div>

      <div className="cineva-divider my-14 w-full opacity-60" />

      {/* Explore Full Program */}
      <div className="mb-8 space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="space-y-1.5">
            <h3 className="font-serif text-3xl sm:text-4xl font-medium tracking-[-0.02em] text-[#f3eee6]">
              Explore Full Program
            </h3>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#a39e95]">
              {filteredMovies.length} of {movies.length} screenings
            </p>
          </div>

          <div className="cineva-input-wrap w-full md:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#a39e95]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, director, genre..."
              className="cineva-input w-full rounded-[14px] py-2.5 pl-9 pr-8 text-xs"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#a39e95] hover:text-[#f3eee6]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Genre filter pills */}
        <div className="flex flex-wrap gap-2">
          {genres.map((genre) => {
            const active = selectedGenre === genre;
            return (
              <motion.button
                key={genre}
                type="button"
                onClick={() => setSelectedGenre(genre)}
                whileTap={{ scale: 0.96 }}
                transition={UI_SPRING}
                className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors duration-150 ${
                  active
                    ? "bg-[var(--cineva-accent)] text-[#07070a] font-semibold"
                    : "border border-white/[0.08] bg-[#16161d]/70 text-[#a39e95] hover:border-white/20 hover:text-[#f3eee6]"
                }`}
              >
                {genre}
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Layout-reflowing poster grid */}
      {filteredMovies.length === 0 ? (
        <div className="cineva-panel rounded-2xl p-12 text-center space-y-2">
          <p className="font-serif text-2xl text-[#f3eee6]">No matching films</p>
          <p className="text-xs text-[#a39e95]">
            Try clearing your search or selecting a different genre.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-5 sm:gap-6 md:grid-cols-3 lg:grid-cols-5">
          {filteredMovies.map((movie) => (
            <motion.div key={movie.id} layout transition={UI_SPRING}>
              <MovieCard
                movie={movie}
                isFocused={movie.id === focusedMovieId}
                onFocus={() => onFocusMovie(movie)}
              />
            </motion.div>
          ))}
        </div>
      )}
    </section>
  );
}
