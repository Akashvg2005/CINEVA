import { NextResponse } from "next/server";
import { requireTheaterOwnerSession } from "@/lib/admin-auth";
import { invalidateAllCatalogCaches } from "@/lib/db";
import { syncLiveNowPlaying } from "@/lib/live-movies";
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

    const res = await syncLiveNowPlaying({
      limit: parsed.data.limit,
      autoScheduleShows: parsed.data.autoScheduleShows,
      targetCinemaIds:
        guard.role === "ADMIN" ? undefined : guard.managedCinemaIds,
    });

    invalidateAllCatalogCaches();
    return NextResponse.json({
      provider: res.provider,
      importedCount: res.imported.length,
      scheduledShowsCount: res.totalScheduledShows,
      movies: res.imported,
    });
  } catch (err) {
    console.error("POST /api/live-movies/sync error:", err);
    return NextResponse.json(
      { error: "Failed to sync live movies" },
      { status: 500 }
    );
  }
}
