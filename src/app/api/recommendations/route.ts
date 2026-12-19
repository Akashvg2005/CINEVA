import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  getUserById,
  listAllShows,
  listBookingsForUser,
  listMovies,
} from "@/lib/db";
import {
  rankRecommendedMovies,
  type RecommendableMovie,
} from "@/lib/embeddings";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const moodsParam = searchParams.get("moods") ?? "";
    const selectedMoods = moodsParam
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const session = await auth();
    const allMovies = await listMovies();

    let watchedMovieIds = new Set<string>();
    let userMoods: string[] = [];

    if (session?.user?.id) {
      const [user, bookings, allShows] = await Promise.all([
        getUserById(session.user.id),
        listBookingsForUser(session.user.id),
        listAllShows(),
      ]);
      userMoods = user?.favoriteMoods ?? [];
      const showMovieMap = new Map(allShows.map((s) => [s.id, s.movieId]));
      watchedMovieIds = new Set(
        bookings
          .filter((b) => b.status === "CONFIRMED")
          .map((b) => showMovieMap.get(b.showId))
          .filter((id): id is string => Boolean(id))
      );
    }

    const effectiveMoods =
      selectedMoods.length > 0 ? selectedMoods : userMoods;

    const candidates: RecommendableMovie[] = allMovies.map((m) => ({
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

    const watchedMovies = candidates.filter((m) => watchedMovieIds.has(m.id));
    const ranked = rankRecommendedMovies({
      candidates,
      watchedMovies,
      selectedMoods: effectiveMoods,
      excludeWatched: false,
    });

    return NextResponse.json({
      recommendations: ranked.slice(0, 5),
      watchedCount: watchedMovies.length,
      activeMoods: effectiveMoods,
    });
  } catch (err) {
    console.error("GET /api/recommendations error:", err);
    return NextResponse.json(
      { error: "Failed to compute recommendations" },
      { status: 500 }
    );
  }
}
