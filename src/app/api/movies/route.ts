import { NextResponse } from "next/server";
import { listAllShows, listMovies } from "@/lib/db";

export async function GET() {
  try {
    const nowIso = new Date().toISOString();
    const [movies, shows] = await Promise.all([listMovies(), listAllShows()]);

    const countByMovie = new Map<string, number>();
    for (const s of shows) {
      if (s.startTime >= nowIso) {
        countByMovie.set(s.movieId, (countByMovie.get(s.movieId) ?? 0) + 1);
      }
    }

    return NextResponse.json({
      movies: movies.map((m) => ({
        ...m,
        _count: { shows: countByMovie.get(m.id) ?? 0 },
      })),
    });
  } catch (err) {
    console.error("GET /api/movies error:", err);
    return NextResponse.json({ error: "Failed to load movies" }, { status: 500 });
  }
}
