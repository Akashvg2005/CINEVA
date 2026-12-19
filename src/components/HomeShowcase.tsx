"use client";

import { useEffect, useMemo, useState } from "react";
import { HeroTrailer, type MovieDTO } from "./HeroTrailer";
import { PosterCarousel } from "./PosterCarousel";
import { MoodRecommendations } from "./MoodRecommendations";

export function HomeShowcase({ movies }: { movies: MovieDTO[] }) {
  const featuredMovies = useMemo(() => {
    const f = movies.filter((m) => m.featured);
    return f.length > 0 ? f : movies.slice(0, 4);
  }, [movies]);

  const [heroIndex, setHeroIndex] = useState(0);
  const [hoveredMovie, setHoveredMovie] = useState<MovieDTO | null>(null);

  const ambientMovie =
    hoveredMovie ?? featuredMovies[heroIndex] ?? movies[0];

  useEffect(() => {
    if (!ambientMovie) return;
    document.documentElement.style.setProperty(
      "--cineva-accent",
      ambientMovie.accentColor
    );
    document.documentElement.style.setProperty(
      "--cineva-secondary",
      ambientMovie.secondaryColor
    );
  }, [ambientMovie]);

  if (movies.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-6 pt-36 pb-24 text-center space-y-4">
        <h1 className="font-serif text-4xl text-white">CINEVA Vault is Empty</h1>
        <p className="text-zinc-400">
          Run <code className="font-mono text-amber-300">npm run db:push</code> and{" "}
          <code className="font-mono text-amber-300">npm run db:seed</code> to populate
          the 10 films, 3 cinemas, 4 screens, and 7-day showtime schedule.
        </p>
      </div>
    );
  }

  return (
    <div
      className="relative transition-colors duration-700"
      style={{
        backgroundImage: ambientMovie
          ? `radial-gradient(ellipse 80% 40% at 50% 0%, ${ambientMovie.secondaryColor}44, transparent 70%)`
          : undefined,
      }}
    >
      <HeroTrailer
        movies={featuredMovies}
        activeIndex={heroIndex}
        onSelectIndex={(idx) => {
          setHoveredMovie(null);
          setHeroIndex(idx);
        }}
      />
      <PosterCarousel
        movies={movies}
        focusedMovieId={ambientMovie?.id ?? movies[0].id}
        onFocusMovie={(movie) => {
          setHoveredMovie(movie);
          const fIdx = featuredMovies.findIndex((m) => m.id === movie.id);
          if (fIdx !== -1) setHeroIndex(fIdx);
        }}
      />
      <MoodRecommendations />
    </div>
  );
}
