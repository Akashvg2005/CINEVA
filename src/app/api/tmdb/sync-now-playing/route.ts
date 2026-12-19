import { NextResponse } from "next/server";
import { requireTheaterOwnerSession } from "@/lib/admin-auth";
import { syncNowPlayingFromTmdb, TmdbConfigError } from "@/lib/tmdb";
import { tmdbSyncSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const guard = await requireTheaterOwnerSession();
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json().catch(() => ({}));
    const parsed = tmdbSyncSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid sync options", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const res = await syncNowPlayingFromTmdb({
      limit: parsed.data.limit,
      autoScheduleShows: parsed.data.autoScheduleShows,
      targetCinemaIds:
        guard.role === "ADMIN" ? undefined : guard.managedCinemaIds,
    });

    return NextResponse.json({
      importedCount: res.imported.length,
      scheduledShowsCount: res.totalScheduledShows,
      movies: res.imported,
    });
  } catch (err) {
    if (err instanceof TmdbConfigError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error("POST /api/tmdb/sync-now-playing error:", err);
    return NextResponse.json(
      { error: "Failed to sync Now Playing from TMDB" },
      { status: 500 }
    );
  }
}
