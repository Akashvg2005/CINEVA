import { NextResponse } from "next/server";
import { z } from "zod";
import { requireTheaterOwnerSession } from "@/lib/admin-auth";
import { invalidateAllCatalogCaches } from "@/lib/db";
import { importLiveMovieToFirestore } from "@/lib/live-movies";

const importSchema = z.object({
  source: z.enum(["apple", "tmdb"]).default("apple"),
  externalId: z.string().min(1),
  featured: z.boolean().default(true),
  autoScheduleShows: z.boolean().default(true),
  preview: z
    .object({
      title: z.string().optional(),
      director: z.string().optional(),
      genre: z.string().optional(),
      releaseDate: z.string().optional(),
      posterUrl: z.string().optional(),
      backdropUrl: z.string().optional(),
      trailerUrl: z.string().nullable().optional(),
      rating: z.string().optional(),
      synopsis: z.string().optional(),
      durationMinutes: z.number().optional(),
    })
    .optional(),
});

export async function POST(request: Request) {
  const guard = await requireTheaterOwnerSession();
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const parsed = importSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid import request", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await importLiveMovieToFirestore({
      source: parsed.data.source,
      externalId: parsed.data.externalId,
      preview: parsed.data.preview,
      featured: parsed.data.featured,
      autoScheduleShows: parsed.data.autoScheduleShows,
      targetCinemaIds:
        guard.role === "ADMIN" ? undefined : guard.managedCinemaIds,
    });

    invalidateAllCatalogCaches();
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error("POST /api/live-movies/import error:", err);
    return NextResponse.json(
      { error: "Failed to import live movie" },
      { status: 500 }
    );
  }
}
