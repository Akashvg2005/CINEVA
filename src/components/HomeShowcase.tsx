"use client";

import { useEffect, useMemo, useState } from "react";
import { HeroTrailer, type MovieDTO } from "./HeroTrailer";
import { PosterCarousel } from "./PosterCarousel";
import {
  MoodRecommendations,
  type RecommendationItem,
} from "./MoodRecommendations";

function adjustAccentForStorm(rawHex: string | undefined): string {
  if (!rawHex) return "#9FC3D9";
  const clean = rawHex.replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return "#9FC3D9";
  let r = parseInt(clean.slice(0, 2), 16);
  let g = parseInt(clean.slice(2, 4), 16);
  let b = parseInt(clean.slice(4, 6), 16);
  const toLinear = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  if (lum < 0.34) {
    r = r + (235 - r) * 0.45;
    g = g + (238 - g) * 0.45;
    b = b + (242 - b) * 0.45;
  }
  const toHex = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function HomeShowcase({
  movies,
  initialRecommendations = [],
}: {
  movies: MovieDTO[];
  initialRecommendations?: RecommendationItem[];
}) {
  const featuredMovies = useMemo(() => {
    const f = movies.filter((m) => m.featured);
    return f.length > 0 ? f.slice(0, 6) : movies.slice(0, 5);
  }, [movies]);

  const [heroIndex, setHeroIndex] = useState(0);
  const [hoveredMovie, setHoveredMovie] = useState<MovieDTO | null>(null);

  const ambientMovie = hoveredMovie ?? featuredMovies[heroIndex] ?? movies[0];

  // Subtle dynamic accent pulled from the focused movie poster
  useEffect(() => {
    if (!ambientMovie) return;
    document.documentElement.style.setProperty(
      "--poster-accent",
      adjustAccentForStorm(ambientMovie.accentColor)
    );
    if (ambientMovie.secondaryColor) {
      document.documentElement.style.setProperty(
        "--poster-accent-2",
        ambientMovie.secondaryColor
      );
    }
  }, [ambientMovie]);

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
