import { listMovies } from "@/lib/db";
import {
  rankRecommendedMovies,
  type RecommendableMovie,
} from "@/lib/embeddings";
import { HomeShowcase } from "@/components/HomeShowcase";
import type { MovieDTO } from "@/components/HeroTrailer";
import type { RecommendationItem } from "@/components/MoodRecommendations";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let movies: MovieDTO[] = [];
  let initialRecommendations: RecommendationItem[] = [];
  let dbError = false;

  try {
    const rawMovies = await listMovies();
    // Strip heavy embedding vectors from the RSC payload sent to the client!
    movies = rawMovies.map(({ embedding: _emb, ...rest }) => {
      void _emb;
      return rest;
    });

    const candidates: RecommendableMovie[] = rawMovies.map((m) => ({
      id: m.id,
      slug: m.slug,
      title: m.title,
      tagline: m.tagline,
      posterUrl: m.posterUrl,
      accentColor: m.accentColor,
      secondaryColor: m.secondaryColor,
      genres: m.genres,
      moodTags: m.moodTags,
      imdbScore: m.imdbScore,
      durationMinutes: m.durationMinutes,
      rating: m.rating,
      embedding: m.embedding,
      synopsis: m.synopsis,
      director: m.director,
    }));

    initialRecommendations = rankRecommendedMovies({
      candidates,
      watchedMovies: [],
      selectedMoods: ["atmospheric", "cosmic"],
      excludeWatched: false,
    })
      .slice(0, 5)
      .map((item) => ({
        movie: {
          id: item.movie.id,
          slug: item.movie.slug,
          title: item.movie.title,
          tagline: item.movie.tagline,
          posterUrl: item.movie.posterUrl,
          accentColor: item.movie.accentColor,
          genres: item.movie.genres,
        },
        matchPercent: item.matchPercent,
        reasons: item.reasons,
      }));
  } catch (err) {
    console.error("Failed to fetch movies from Firestore:", err);
    dbError = true;
  }

  if (dbError) {
    return (
      <div className="mx-auto max-w-2xl px-6 pt-36 pb-24 text-center space-y-4">
        <p className="font-mono text-xs uppercase tracking-[0.25em] text-amber-400">
          Firebase Firestore Setup Required
        </p>
        <h1 className="font-serif text-4xl text-white">
          Connect Cloud Firestore to Launch CINEVA
        </h1>
        <p className="text-sm text-zinc-400 leading-relaxed">
          Configure <code className="font-mono text-zinc-200">FIREBASE_PROJECT_ID</code> and{" "}
          <code className="font-mono text-zinc-200">FIREBASE_SERVICE_ACCOUNT_JSON</code> (or{" "}
          <code className="font-mono text-zinc-200">FIRESTORE_EMULATOR_HOST</code>) in{" "}
          <code className="font-mono text-zinc-200">.env</code>, then run{" "}
          <code className="font-mono text-amber-300">npm run db:seed</code>.
        </p>
      </div>
    );
  }

  return (
    <HomeShowcase
      movies={movies}
      initialRecommendations={initialRecommendations}
    />
  );
}
