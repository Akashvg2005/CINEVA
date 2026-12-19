import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/admin-auth";
import { getMovieBySlug, type MovieDoc } from "@/lib/db";
import { buildMovieEmbeddingText, generateEmbedding } from "@/lib/embeddings";
import { COLLECTIONS, getFirestoreDb } from "@/lib/firebase-admin";
import { adminCreateMovieSchema } from "@/lib/validation";

function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function POST(request: Request) {
  const guard = await requireAdminSession();
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const parsed = adminCreateMovieSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid movie input", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const baseSlug = slugify(d.title) || `film-${Date.now()}`;
    const existing = await getMovieBySlug(baseSlug);
    const slug = existing ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    const embedding = await generateEmbedding(
      buildMovieEmbeddingText({
        title: d.title,
        tagline: d.tagline,
        synopsis: d.synopsis,
        director: d.director,
        genres: d.genres,
        moodTags: d.moodTags,
      })
    );

    const id = `mov_${crypto.randomBytes(6).toString("hex")}`;
    const nowIso = new Date().toISOString();

    const movie: MovieDoc = {
      id,
      slug,
      title: d.title,
      tagline: d.tagline,
      synopsis: d.synopsis,
      director: d.director,
      cast: d.cast,
      genres: d.genres,
      moodTags: d.moodTags,
      durationMinutes: d.durationMinutes,
      rating: d.rating,
      releaseDate: nowIso,
      posterUrl: "/posters/nocturne-in-amber.svg",
      backdropUrl: "/backdrops/nocturne-in-amber.svg",
      trailerUrl: `cineva://reel/${slug}`,
      accentColor: d.accentColor,
      secondaryColor: d.secondaryColor,
      imdbScore: 8.2,
      featured: d.featured,
      embedding,
      spoilerFreeSummary: `New release ${d.title} directed by ${d.director}. Explore showtimes for big-screen viewing.`,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const db = getFirestoreDb();
    await db.collection(COLLECTIONS.movies).doc(id).set(movie);

    return NextResponse.json({ movie }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/movies error:", err);
    return NextResponse.json(
      { error: "Failed to create movie" },
      { status: 500 }
    );
  }
}
