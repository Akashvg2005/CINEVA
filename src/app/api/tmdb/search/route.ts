import { NextResponse } from "next/server";
import { requireTheaterOwnerSession } from "@/lib/admin-auth";
import {
  fetchTmdbNowPlaying,
  isTmdbConfigured,
  searchTmdbMovies,
  TmdbConfigError,
} from "@/lib/tmdb";

export async function GET(request: Request) {
  const guard = await requireTheaterOwnerSession();
  if (!guard.ok) return guard.response;

  if (!isTmdbConfigured()) {
    return NextResponse.json(
      {
        configured: false,
        results: [],
        error:
          "TMDB_API_KEY is not set in .env. Add a free TMDB API key or v4 Read Access Token to import real-time movies.",
      },
      { status: 200 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q")?.trim() ?? "";
    const results = query
      ? await searchTmdbMovies(query)
      : await fetchTmdbNowPlaying(1);

    return NextResponse.json({
      configured: true,
      results: results.slice(0, 12),
    });
  } catch (err) {
    if (err instanceof TmdbConfigError) {
      return NextResponse.json(
        { configured: false, results: [], error: err.message },
        { status: 200 }
      );
    }
    console.error("GET /api/tmdb/search error:", err);
    return NextResponse.json(
      { configured: true, error: "Failed to query TMDB" },
      { status: 500 }
    );
  }
}
