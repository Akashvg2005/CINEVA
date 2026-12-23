import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/admin-auth";
import {
  getMovieBySlug,
  invalidateMoviesCache,
  type MovieDoc,
} from "@/lib/db";
import { buildMovieEmbeddingText, generateEmbedding } from "@/lib/embeddings";
import { COLLECTIONS, getFirestoreDb } from "@/lib/firebase-admin";
import {
  isValidOptionalMediaUrl,
  normalizeImdbInput,
  normalizeTrailerForStorage,
  pickDefaultPosterPair,
} from "@/lib/media-links";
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
    if (d.trailerUrl && !isValidOptionalMediaUrl(d.trailerUrl)) {
      return NextResponse.json(
        { error: "Trailer link must be a valid http(s) URL." },
        { status: 400 }
      );
    }
    if (d.posterUrl && !isValidOptionalMediaUrl(d.posterUrl)) {
      return NextResponse.json(
        { error: "Poster URL must be a valid http(s) URL or local path." },
        { status: 400 }
      );
    }
    if (d.backdropUrl && !isValidOptionalMediaUrl(d.backdropUrl)) {
      return NextResponse.json(
        { error: "Backdrop URL must be a valid http(s) URL or local path." },
        { status: 400 }
      );
    }
    if (d.imdbUrl?.trim() && !normalizeImdbInput(d.imdbUrl).imdbUrl) {
      return NextResponse.json(
        { error: "IMDb link must be an imdb.com URL or ID like tt1234567." },
        { status: 400 }
      );
    }

    const baseSlug = slugify(d.title) || `film-${Date.now()}`;
    const existing = await getMovieBySlug(baseSlug);
    const slug = existing
      ? `${baseSlug}-${Date.now().toString().slice(-4)}`
      : baseSlug;

    const defaults = pickDefaultPosterPair(d.genres);
    const imdbInfo = normalizeImdbInput(d.imdbUrl);
    const trailerStored = normalizeTrailerForStorage(d.trailerUrl, slug);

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
      title: d.title.trim(),
      tagline: d.tagline.trim(),
      synopsis: d.synopsis.trim(),
      director: d.director.trim(),
      cast: d.cast.map((c) => c.trim()).filter(Boolean),
      genres: d.genres.map((g) => g.trim()).filter(Boolean),
      moodTags: d.moodTags.map((m) => m.trim().toLowerCase()).filter(Boolean),
      durationMinutes: d.durationMinutes,
      rating: d.rating.trim(),
      releaseDate: d.releaseDate?.trim() || nowIso.slice(0, 10),
      posterUrl: d.posterUrl?.trim() || defaults.posterUrl,
      backdropUrl:
        d.backdropUrl?.trim() || d.posterUrl?.trim() || defaults.backdropUrl,
      trailerUrl: trailerStored,
      imdbId: imdbInfo.imdbId,
      imdbUrl: imdbInfo.imdbUrl,
      accentColor: d.accentColor,
      secondaryColor: d.secondaryColor,
      imdbScore: d.imdbScore ?? 8.2,
      featured: d.featured,
      embedding,
      spoilerFreeSummary: `New release ${d.title.trim()} directed by ${d.director.trim()}. Explore showtimes for big-screen viewing.`,
      addedByUserId: guard.session.user?.id ?? null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const db = getFirestoreDb();
    await db.collection(COLLECTIONS.movies).doc(id).set(movie);
    invalidateMoviesCache();
    revalidatePath("/");
    revalidatePath(`/movies/${movie.slug}`);

    return NextResponse.json({ movie }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/movies error:", err);
    return NextResponse.json(
      { error: "Failed to create movie" },
      { status: 500 }
    );
  }
}
