import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { requireTheaterOwnerSession } from "@/lib/admin-auth";
import {
  getMovieById,
  getMovieBySlug,
  invalidateMoviesCache,
  invalidateShowsCache,
  listScreensMap,
  type MovieDoc,
  type ShowDoc,
} from "@/lib/db";
import { buildMovieEmbeddingText, generateEmbedding } from "@/lib/embeddings";
import { COLLECTIONS, getFirestoreDb } from "@/lib/firebase-admin";
import {
  isValidOptionalMediaUrl,
  normalizeImdbInput,
  normalizeTrailerForStorage,
  pickDefaultPosterPair,
} from "@/lib/media-links";
import {
  theaterCreateMovieSchema,
  theaterUpdateMovieMarketingSchema,
} from "@/lib/validation";

function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function POST(request: Request) {
  const guard = await requireTheaterOwnerSession();
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const parsed = theaterCreateMovieSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          error: firstIssue
            ? `Invalid movie input (${firstIssue.path.join(".")}: ${firstIssue.message})`
            : "Invalid movie input",
          issues: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const d = parsed.data;

    if (d.trailerUrl && !isValidOptionalMediaUrl(d.trailerUrl)) {
      return NextResponse.json(
        { error: "Trailer link must be a valid http(s) URL (YouTube, Vimeo, or direct video)." },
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
    if (d.imdbUrl?.trim()) {
      const normalized = normalizeImdbInput(d.imdbUrl);
      if (!normalized.imdbUrl) {
        return NextResponse.json(
          { error: "IMDb link must be an imdb.com URL or an IMDb ID like tt1234567." },
          { status: 400 }
        );
      }
    }

    const screensMap = await listScreensMap();
    const targetScreens = d.preferredScreenIds
      .map((sid) => screensMap.get(sid))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));

    for (const sc of targetScreens) {
      if (
        guard.role !== "ADMIN" &&
        !guard.managedCinemaIds.includes(sc.cinemaId)
      ) {
        return NextResponse.json(
          { error: `You do not manage the selected screen (${sc.name}).` },
          { status: 403 }
        );
      }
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
    const releaseDate = d.releaseDate?.trim()
      ? d.releaseDate.trim()
      : nowIso.slice(0, 10);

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
      releaseDate,
      posterUrl: d.posterUrl?.trim() || defaults.posterUrl,
      backdropUrl:
        d.backdropUrl?.trim() || d.posterUrl?.trim() || defaults.backdropUrl,
      trailerUrl: trailerStored,
      imdbId: imdbInfo.imdbId,
      imdbUrl: imdbInfo.imdbUrl,
      accentColor: d.accentColor,
      secondaryColor: d.secondaryColor,
      imdbScore: d.imdbScore ?? 8.0,
      featured: d.featured,
      embedding,
      spoilerFreeSummary: `Now playing: ${d.title.trim()}, directed by ${d.director.trim()}. Book seats for an immersive big-screen experience.`,
      addedByUserId: guard.session.user?.id ?? null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const db = getFirestoreDb();
    const batch = db.batch();
    batch.set(db.collection(COLLECTIONS.movies).doc(id), movie);

    const scheduledShows: ShowDoc[] = [];
    if (targetScreens.length > 0) {
      const startIso = d.initialStartTime
        ? new Date(d.initialStartTime).toISOString()
        : new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const priceTiers = d.priceTiers ?? {
        STANDARD: 1600,
        PREMIUM: 2200,
        VIP: 3200,
      };
      const language = d.initialLanguage?.trim() || "English";

      for (const sc of targetScreens) {
        const showId = `shw_${crypto.randomBytes(8).toString("hex")}`;
        const show: ShowDoc = {
          id: showId,
          movieId: id,
          screenId: sc.id,
          startTime: startIso,
          format: d.initialFormat?.trim() || sc.format || "2D",
          language,
          priceTiers,
        };
        batch.set(db.collection(COLLECTIONS.shows).doc(showId), show);
        scheduledShows.push(show);
      }
    }

    await batch.commit();
    invalidateMoviesCache();
    if (scheduledShows.length > 0) invalidateShowsCache();

    revalidatePath("/");
    revalidatePath(`/movies/${movie.slug}`);

    return NextResponse.json(
      { movie, scheduledShows, scheduledCount: scheduledShows.length },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/theater/movies error:", err);
    return NextResponse.json(
      { error: "Failed to publish movie" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const guard = await requireTheaterOwnerSession();
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const parsed = theaterUpdateMovieMarketingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid marketing update input", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const movie = await getMovieById(parsed.data.movieId);
    if (!movie) {
      return NextResponse.json({ error: "Movie not found" }, { status: 404 });
    }

    const updates: Partial<MovieDoc> = {
      updatedAt: new Date().toISOString(),
    };

    if (parsed.data.trailerUrl !== undefined) {
      if (
        parsed.data.trailerUrl.trim() &&
        !isValidOptionalMediaUrl(parsed.data.trailerUrl)
      ) {
        return NextResponse.json(
          { error: "Trailer link must be a valid http(s) URL." },
          { status: 400 }
        );
      }
      updates.trailerUrl = normalizeTrailerForStorage(
        parsed.data.trailerUrl,
        movie.slug
      );
    }

    if (parsed.data.imdbUrl !== undefined) {
      if (!parsed.data.imdbUrl.trim()) {
        updates.imdbId = null;
        updates.imdbUrl = null;
      } else {
        const imdbInfo = normalizeImdbInput(parsed.data.imdbUrl);
        if (!imdbInfo.imdbUrl) {
          return NextResponse.json(
            { error: "Enter a valid IMDb URL or ID (e.g. tt1234567)." },
            { status: 400 }
          );
        }
        updates.imdbId = imdbInfo.imdbId;
        updates.imdbUrl = imdbInfo.imdbUrl;
      }
    }

    if (parsed.data.imdbScore !== undefined) {
      updates.imdbScore = parsed.data.imdbScore;
    }

    if (parsed.data.posterUrl?.trim()) {
      if (!isValidOptionalMediaUrl(parsed.data.posterUrl)) {
        return NextResponse.json(
          { error: "Invalid poster URL." },
          { status: 400 }
        );
      }
      updates.posterUrl = parsed.data.posterUrl.trim();
    }

    if (parsed.data.backdropUrl?.trim()) {
      if (!isValidOptionalMediaUrl(parsed.data.backdropUrl)) {
        return NextResponse.json(
          { error: "Invalid backdrop URL." },
          { status: 400 }
        );
      }
      updates.backdropUrl = parsed.data.backdropUrl.trim();
    }

    const db = getFirestoreDb();
    const ref = db.collection(COLLECTIONS.movies).doc(movie.id);
    await ref.update(updates);
    invalidateMoviesCache();
    revalidatePath("/");
    revalidatePath(`/movies/${movie.slug}`);

    const updated = (await ref.get()).data() as MovieDoc;
    return NextResponse.json({ movie: updated });
  } catch (err) {
    console.error("PATCH /api/theater/movies error:", err);
    return NextResponse.json(
      { error: "Failed to update marketing links" },
      { status: 500 }
    );
  }
}
