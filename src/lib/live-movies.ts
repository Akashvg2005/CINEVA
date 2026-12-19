import { buildMovieEmbeddingText, generateEmbedding } from "./embeddings";
import type { MovieDoc, ReviewDoc, ShowDoc } from "./db";
import { listAllShows, listMovies, listScreensMap } from "./db";
import { COLLECTIONS, getFirestoreDb } from "./firebase-admin";
import { derivePaletteAndMoods, isTmdbConfigured, searchTmdbMovies, importTmdbMovieToFirestore } from "./tmdb";

export interface LiveMoviePreview {
  source: "apple" | "tmdb";
  externalId: string;
  title: string;
  director: string;
  genre: string;
  releaseDate: string;
  posterUrl: string;
  backdropUrl: string;
  trailerUrl: string | null;
  rating: string;
  synopsis: string;
  durationMinutes: number;
}

interface AppleRssEntry {
  id?: { attributes?: { "im:id"?: string } };
  "im:name"?: { label?: string };
  "im:artist"?: { label?: string };
  "im:image"?: Array<{ label?: string }>;
  summary?: { label?: string };
  category?: { attributes?: { term?: string; label?: string } };
  "im:releaseDate"?: { label?: string };
  link?: Array<{
    attributes?: { rel?: string; type?: string; href?: string };
  }>;
}

interface AppleLookupTrack {
  trackId: number;
  kind?: string;
  trackName: string;
  artistName?: string;
  primaryGenreName?: string;
  contentAdvisoryRating?: string;
  trackTimeMillis?: number;
  releaseDate?: string;
  artworkUrl100?: string;
  previewUrl?: string;
  shortDescription?: string;
  longDescription?: string;
}

function upscaleAppleArtwork(url: string | undefined, size: string): string {
  if (!url) return "/posters/nocturne-in-amber.svg";
  return url.replace(/\/\d+x\d+bb\.(png|jpg)$/i, `/${size}bb.jpg`);
}

function slugify(title: string, id: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${base || "movie"}-${id}`;
}

export async function fetchAppleTopMovies(limit = 15): Promise<LiveMoviePreview[]> {
  const res = await fetch(
    `https://itunes.apple.com/us/rss/topmovies/limit=${Math.min(50, limit)}/json`,
    { cache: "no-store" }
  );
  if (!res.ok) {
    throw new Error(`Apple Movies RSS returned HTTP ${res.status}`);
  }
  const json = (await res.json()) as { feed?: { entry?: AppleRssEntry[] } };
  const entries = json.feed?.entry ?? [];

  return entries
    .map((e): LiveMoviePreview | null => {
      const id = e.id?.attributes?.["im:id"];
      const title = e["im:name"]?.label;
      if (!id || !title) return null;

      const rawImg = e["im:image"]?.[e["im:image"].length - 1]?.label;
      const trailerLink = e.link?.find(
        (l) => l.attributes?.rel === "enclosure" && l.attributes?.href
      )?.attributes?.href;

      return {
        source: "apple",
        externalId: id,
        title,
        director: e["im:artist"]?.label || "Featured Director",
        genre: e.category?.attributes?.term || "Drama",
        releaseDate: e["im:releaseDate"]?.label || new Date().toISOString(),
        posterUrl: upscaleAppleArtwork(rawImg, "600x900"),
        backdropUrl: upscaleAppleArtwork(rawImg, "1200x1800"),
        trailerUrl: trailerLink ?? null,
        rating: "PG-13",
        synopsis:
          e.summary?.label ||
          `${title} — Live theatrical & digital feature screening.`,
        durationMinutes: 124,
      };
    })
    .filter((x): x is LiveMoviePreview => Boolean(x));
}

export async function searchAppleMovies(query: string): Promise<LiveMoviePreview[]> {
  const res = await fetch(
    `https://itunes.apple.com/search?term=${encodeURIComponent(
      query
    )}&country=us&limit=25`,
    { cache: "no-store" }
  );
  if (!res.ok) {
    throw new Error(`Apple Search returned HTTP ${res.status}`);
  }
  const json = (await res.json()) as { results?: AppleLookupTrack[] };
  const movies = (json.results ?? []).filter(
    (r) => r.kind === "feature-movie" && r.trackId && r.trackName
  );

  return movies.slice(0, 12).map((m) => ({
    source: "apple",
    externalId: String(m.trackId),
    title: m.trackName,
    director: m.artistName || "Featured Director",
    genre: m.primaryGenreName || "Drama",
    releaseDate: m.releaseDate || new Date().toISOString(),
    posterUrl: upscaleAppleArtwork(m.artworkUrl100, "600x900"),
    backdropUrl: upscaleAppleArtwork(m.artworkUrl100, "1200x1800"),
    trailerUrl: m.previewUrl ?? null,
    rating: m.contentAdvisoryRating || "PG-13",
    synopsis:
      m.longDescription ||
      m.shortDescription ||
      `${m.trackName} — Live theatrical feature.`,
    durationMinutes:
      m.trackTimeMillis && m.trackTimeMillis > 1800000
        ? Math.round(m.trackTimeMillis / 60000)
        : 124,
  }));
}

async function lookupAppleMovieById(trackId: string): Promise<LiveMoviePreview | null> {
  const res = await fetch(
    `https://itunes.apple.com/lookup?id=${encodeURIComponent(trackId)}`,
    { cache: "no-store" }
  );
  if (!res.ok) return null;
  const json = (await res.json()) as { results?: AppleLookupTrack[] };
  const m = json.results?.find((r) => r.trackId);
  if (!m) return null;

  return {
    source: "apple",
    externalId: String(m.trackId),
    title: m.trackName,
    director: m.artistName || "Featured Director",
    genre: m.primaryGenreName || "Drama",
    releaseDate: m.releaseDate || new Date().toISOString(),
    posterUrl: upscaleAppleArtwork(m.artworkUrl100, "600x900"),
    backdropUrl: upscaleAppleArtwork(m.artworkUrl100, "1200x1800"),
    trailerUrl: m.previewUrl ?? null,
    rating: m.contentAdvisoryRating || "PG-13",
    synopsis:
      m.longDescription ||
      m.shortDescription ||
      `${m.trackName} — Live theatrical feature.`,
    durationMinutes:
      m.trackTimeMillis && m.trackTimeMillis > 1800000
        ? Math.round(m.trackTimeMillis / 60000)
        : 124,
  };
}

export async function searchLiveMovies(query?: string): Promise<{
  provider: "apple" | "tmdb";
  results: LiveMoviePreview[];
}> {
  if (isTmdbConfigured()) {
    const tmdbRes = query
      ? await searchTmdbMovies(query)
      : await import("./tmdb").then((m) => m.fetchTmdbNowPlaying(1));
    return {
      provider: "tmdb",
      results: tmdbRes.slice(0, 12).map((item) => ({
        source: "tmdb",
        externalId: String(item.id),
        title: item.title,
        director: "TMDB Featured",
        genre: "Now Playing",
        releaseDate: item.release_date || new Date().toISOString(),
        posterUrl: item.poster_path
          ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
          : "/posters/nocturne-in-amber.svg",
        backdropUrl: item.backdrop_path
          ? `https://image.tmdb.org/t/p/w1280${item.backdrop_path}`
          : "/backdrops/nocturne-in-amber.svg",
        trailerUrl: null,
        rating: "PG-13",
        synopsis: item.overview || item.title,
        durationMinutes: 125,
      })),
    };
  }

  const results = query?.trim()
    ? await searchAppleMovies(query.trim())
    : await fetchAppleTopMovies(12);

  return { provider: "apple", results };
}

export async function importLiveMovieToFirestore(params: {
  source: "apple" | "tmdb";
  externalId: string;
  preview?: Partial<LiveMoviePreview>;
  featured?: boolean;
  autoScheduleShows?: boolean;
  targetCinemaIds?: string[];
}): Promise<{ movie: MovieDoc; scheduledShowsCount: number }> {
  if (params.source === "tmdb") {
    return importTmdbMovieToFirestore({
      tmdbId: Number(params.externalId),
      featured: params.featured,
      autoScheduleShows: params.autoScheduleShows,
      targetCinemaIds: params.targetCinemaIds,
    });
  }

  // Fetch rich lookup details (rating, runtime, full synopsis, .m4v trailer)
  const lookedUp = await lookupAppleMovieById(params.externalId);
  const item: LiveMoviePreview = {
    source: "apple",
    externalId: params.externalId,
    title: lookedUp?.title || params.preview?.title || "Untitled Feature",
    director:
      lookedUp?.director || params.preview?.director || "Featured Director",
    genre: lookedUp?.genre || params.preview?.genre || "Drama",
    releaseDate:
      lookedUp?.releaseDate ||
      params.preview?.releaseDate ||
      new Date().toISOString(),
    posterUrl:
      lookedUp?.posterUrl ||
      params.preview?.posterUrl ||
      "/posters/nocturne-in-amber.svg",
    backdropUrl:
      lookedUp?.backdropUrl ||
      params.preview?.backdropUrl ||
      "/backdrops/nocturne-in-amber.svg",
    trailerUrl: lookedUp?.trailerUrl || params.preview?.trailerUrl || null,
    rating: lookedUp?.rating || params.preview?.rating || "PG-13",
    synopsis:
      lookedUp?.synopsis ||
      params.preview?.synopsis ||
      "Live theatrical feature screening.",
    durationMinutes:
      lookedUp?.durationMinutes || params.preview?.durationMinutes || 124,
  };

  const genres = item.genre
    .split("&")
    .map((g) => g.trim())
    .filter(Boolean);
  const palette = derivePaletteAndMoods(
    genres.length > 0 ? genres : ["Drama"]
  );

  const slug = slugify(item.title, item.externalId);
  const movieId = `mov_live_${item.externalId}`;
  const nowIso = new Date().toISOString();
  const tagline = `${item.title} — Now Playing in CINEVA Laser.`;

  const embedding = await generateEmbedding(
    buildMovieEmbeddingText({
      title: item.title,
      tagline,
      synopsis: item.synopsis,
      director: item.director,
      genres,
      moodTags: palette.moods,
    })
  );

  const movie: MovieDoc = {
    id: movieId,
    slug,
    title: item.title,
    tagline,
    synopsis: item.synopsis,
    director: item.director,
    cast: [item.director, "Ensemble Cast"],
    genres: genres.length > 0 ? genres : ["Drama"],
    moodTags: palette.moods,
    durationMinutes: item.durationMinutes,
    rating: item.rating,
    releaseDate: new Date(item.releaseDate).toISOString(),
    posterUrl: item.posterUrl,
    backdropUrl: item.backdropUrl,
    trailerUrl: item.trailerUrl || `cineva://reel/${slug}`,
    accentColor: palette.accent,
    secondaryColor: palette.secondary,
    imdbScore: 8.2,
    featured: params.featured ?? true,
    embedding,
    spoilerFreeSummary: `Live theatrical release directed by ${item.director}. Audiences highlight ${item.title}'s ${palette.moods
      .slice(0, 2)
      .join(" and ")} storytelling—no spoilers included.`,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const db = getFirestoreDb();
  await db.collection(COLLECTIONS.movies).doc(movie.id).set(movie, { merge: true });

  const existingRev = await db
    .collection(COLLECTIONS.reviews)
    .where("movieId", "==", movie.id)
    .limit(1)
    .get();
  if (existingRev.empty) {
    const rev: ReviewDoc = {
      id: `rev_${movie.id}_1`,
      movieId: movie.id,
      userId: null,
      authorName: "CINEVA Live Wire",
      rating: 8,
      content: `${item.title} brings striking big-screen presence and crisp sound design for IMAX and Dolby Atmos auditoriums.`,
      hasSpoilers: false,
      createdAt: nowIso,
    };
    await db.collection(COLLECTIONS.reviews).doc(rev.id).set(rev);
  }

  let scheduledShowsCount = 0;
  if (params.autoScheduleShows) {
    const [screensMap, existingShows] = await Promise.all([
      listScreensMap(),
      listAllShows(),
    ]);
    const hasShow = existingShows.some(
      (s) => s.movieId === movie.id && s.startTime >= nowIso
    );
    if (!hasShow) {
      const targetScreens = Array.from(screensMap.values()).filter((sc) =>
        params.targetCinemaIds && params.targetCinemaIds.length > 0
          ? params.targetCinemaIds.includes(sc.cinemaId)
          : true
      );
      const batch = db.batch();
      const baseDay = new Date();
      baseDay.setHours(0, 0, 0, 0);

      for (let d = 0; d < 3; d++) {
        for (const sc of targetScreens.slice(0, 2)) {
          const slot = new Date(baseDay);
          slot.setDate(baseDay.getDate() + d);
          slot.setHours(d % 2 === 0 ? 19 : 21, d % 2 === 0 ? 0 : 15, 0, 0);

          const showId = `shw_live_${item.externalId}_${sc.id}_d${d}`;
          const show: ShowDoc = {
            id: showId,
            movieId: movie.id,
            screenId: sc.id,
            startTime: slot.toISOString(),
            format: sc.format,
            language: "English",
            priceTiers:
              sc.format === "IMAX"
                ? { STANDARD: 1800, PREMIUM: 2400, VIP: 3400 }
                : { STANDARD: 1500, PREMIUM: 2100, VIP: 2900 },
          };
          batch.set(db.collection(COLLECTIONS.shows).doc(showId), show);
          scheduledShowsCount++;
        }
      }
      if (scheduledShowsCount > 0) {
        await batch.commit();
      }
    }
  }

  return { movie, scheduledShowsCount };
}

export async function syncLiveNowPlaying(params: {
  limit?: number;
  autoScheduleShows?: boolean;
  targetCinemaIds?: string[];
}) {
  const limit = Math.min(10, Math.max(1, params.limit ?? 5));
  const { provider, results } = await searchLiveMovies();
  const existingMovies = await listMovies();
  const existingIds = new Set(existingMovies.map((m) => m.id));

  const imported: MovieDoc[] = [];
  let totalScheduledShows = 0;

  for (const item of results.slice(0, limit)) {
    const idKey =
      item.source === "tmdb"
        ? `mov_tmdb_${item.externalId}`
        : `mov_live_${item.externalId}`;
    const res = await importLiveMovieToFirestore({
      source: item.source,
      externalId: item.externalId,
      preview: item,
      featured: !existingIds.has(idKey),
      autoScheduleShows: params.autoScheduleShows ?? true,
      targetCinemaIds: params.targetCinemaIds,
    });
    imported.push(res.movie);
    totalScheduledShows += res.scheduledShowsCount;
  }

  return { provider, imported, totalScheduledShows };
}
