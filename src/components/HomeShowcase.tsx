"use client";

import { useEffect, useMemo, useState } from "react";
import { HeroTrailer, type MovieDTO } from "./HeroTrailer";
import { PosterCarousel } from "./PosterCarousel";
import {
  MoodRecommendations,
  type RecommendationItem,
} from "./MoodRecommendations";
import { applyDynamicPosterAccent, useTheme } from "./ThemeProvider";

export function HomeShowcase({
  movies,
  initialRecommendations = [],
}: {
  movies: MovieDTO[];
  initialRecommendations?: RecommendationItem[];
}) {
  const { theme } = useTheme();
  const featuredMovies = useMemo(() => {
    const f = movies.filter((m) => m.featured);
    return f.length > 0 ? f.slice(0, 6) : movies.slice(0, 5);
  }, [movies]);

  const [heroIndex, setHeroIndex] = useState(0);
  const [hoveredMovie, setHoveredMovie] = useState<MovieDTO | null>(null);

  const ambientMovie = hoveredMovie ?? featuredMovies[heroIndex] ?? movies[0];

  // Dynamically adapt focused poster accent while keeping WCAG contrast per theme
  useEffect(() => {
    if (!ambientMovie) return;
    applyDynamicPosterAccent(
      ambientMovie.accentColor,
      ambientMovie.secondaryColor,
      theme
    );
  }, [ambientMovie, theme]);

  if (movies.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-6 pt-36 pb-24 text-center space-y-4">
        <h1 className="font-serif text-4xl text-[var(--text)]">Now Playing Soon</h1>
        <p className="text-[var(--text-muted)]">
          Upcoming screenings are being scheduled. Please check back shortly.
        </p>
      </div>
    );
  }

  return (
    <div className="relative">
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
      <MoodRecommendations initialItems={initialRecommendations} />
    </div>
  );
}
