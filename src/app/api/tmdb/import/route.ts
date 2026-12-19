import { NextResponse } from "next/server";
import { requireTheaterOwnerSession } from "@/lib/admin-auth";
import { importTmdbMovieToFirestore, TmdbConfigError } from "@/lib/tmdb";
import { tmdbImportSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const guard = await requireTheaterOwnerSession();
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const parsed = tmdbImportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid TMDB import request", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await importTmdbMovieToFirestore({
      tmdbId: parsed.data.tmdbId,
      featured: parsed.data.featured,
      autoScheduleShows: parsed.data.autoScheduleShows,
      targetCinemaIds:
        guard.role === "ADMIN" ? undefined : guard.managedCinemaIds,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof TmdbConfigError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error("POST /api/tmdb/import error:", err);
    return NextResponse.json(
      { error: "Failed to import TMDB movie" },
      { status: 500 }
    );
  }
}
