import { buildMovieEmbeddingText, generateEmbedding } from "./embeddings";
import type { MovieDoc, ReviewDoc, ShowDoc } from "./db";
import { listAllShows, listMovies, listScreensMap } from "./db";
import { COLLECTIONS, getFirestoreDb } from "./firebase-admin";

const TMDB_BASE = "https://api.themoviedb.org/3";
const TMDB_IMG_POSTER = "https://image.tmdb.org/t/p/w780";
const TMDB_IMG_BACKDROP = "https://image.tmdb.org/t/p/w1280";

export function isTmdbConfigured(): boolean {
  const key = process.env.TMDB_API_KEY?.trim() ?? "";
  return key.length > 10 && !key.includes("...");
}

export class TmdbConfigError extends Error {
  constructor(message = "TMDB_API_KEY is not configured in .env") {
    super(message);
    this.name = "TmdbConfigError";
  }
}

async function tmdbFetch<T>(path: string): Promise<T> {
  if (!isTmdbConfigured()) {
    throw new TmdbConfigError();
  }
  const key = process.env.TMDB_API_KEY!.trim();
  const isBearer = key.startsWith("eyJ");
  const sep = path.includes("?") ? "&" : "?";
  const url = isBearer
    ? `${TMDB_BASE}${path}`
    : `${TMDB_BASE}${path}${sep}api_key=${encodeURIComponent(key)}`;

  const res = await fetch(url, {
    headers: isBearer
      ? { Authorization: `Bearer ${key}`, accept: "application/json" }
      : { accept: "application/json" },
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`TMDB API returned HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

export interface TmdbSearchItem {
  id: number;
  title: string;
  overview: string;
  release_date: string;
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average: number;
  genre_ids?: number[];
}

export async function fetchTmdbNowPlaying(page = 1): Promise<TmdbSearchItem[]> {
  const data = await tmdbFetch<{ results: TmdbSearchItem[] }>(
    `/movie/now_playing?language=en-US&page=${page}`
  );
  return data.results ?? [];
}

export async function searchTmdbMovies(query: string): Promise<TmdbSearchItem[]> {
  const data = await tmdbFetch<{ results: TmdbSearchItem[] }>(
    `/search/movie?query=${encodeURIComponent(query)}&language=en-US&include_adult=false&page=1`
  );
  return data.results ?? [];
}

const GENRE_COLOR_PALETTES: Record<
  string,
  { accent: string; secondary: string; moods: string[] }
> = {
  "Science Fiction": {
    accent: "#38BDF8",
    secondary: "#0B2447",
    moods: ["cosmic", "immersive", "tense"],
  },
  "Sci-Fi & Fantasy": {
    accent: "#38BDF8",
    secondary: "#0B2447",
    moods: ["cosmic", "immersive", "epic"],
  },
  "Sci-Fi": {
    accent: "#38BDF8",
    secondary: "#0B2447",
    moods: ["cosmic", "immersive", "tense"],
  },
  Thriller: {
    accent: "#F43F5E",
    secondary: "#2E1035",
    moods: ["tense", "dark", "intense"],
  },
  "Mystery & Suspense": {
    accent: "#E59A3C",
    secondary: "#4A1E0E",
    moods: ["atmospheric", "slow-burn", "tense"],
  },
  Mystery: {
    accent: "#E59A3C",
    secondary: "#4A1E0E",
    moods: ["atmospheric", "slow-burn", "enigmatic"],
  },
  "Action & Adventure": {
    accent: "#FB7135",
    secondary: "#33110B",
    moods: ["kinetic", "intense", "epic"],
  },
  Action: {
    accent: "#FB7135",
    secondary: "#33110B",
    moods: ["kinetic", "intense", "epic"],
  },
  Comedy: {
    accent: "#FBBF24",
    secondary: "#2E1E0F",
    moods: ["warm", "uplifting", "stylish"],
  },
  "Kids & Family": {
    accent: "#34D399",
    secondary: "#062C22",
    moods: ["warm", "heartfelt", "uplifting"],
  },
  Adventure: {
    accent: "#2DD4BF",
    secondary: "#0D3338",
    moods: ["sweeping", "epic", "visual"],
  },
  Romance: {
    accent: "#F472B6",
    secondary: "#1F1638",
    moods: ["intimate", "dreamy", "nostalgic"],
  },
  Horror: {
    accent: "#EF4444",
    secondary: "#1C080A",
    moods: ["dark", "eerie", "tense"],
  },
  Animation: {
    accent: "#FBBF24",
    secondary: "#1E1B4B",
    moods: ["warm", "visual", "uplifting"],
  },
  Music: {
    accent: "#CBD5E1",
    secondary: "#1E293B",
    moods: ["musical", "passionate", "uplifting"],
  },
  Drama: {
    accent: "#E59A3C",
    secondary: "#24162B",
    moods: ["thoughtful", "atmospheric", "poetic"],
  },
};

export function derivePaletteAndMoods(genres: string[]) {
  for (const g of genres) {
    if (GENRE_COLOR_PALETTES[g]) {
      return GENRE_COLOR_PALETTES[g];
    }
  }
  return {
    accent: "#E59A3C",
    secondary: "#1B1528",
    moods: ["atmospheric", "visual", "immersive"],
  };
}

interface TmdbMovieDetailResponse {
  id: number;
  title: string;
  tagline: string;
  overview: string;
  runtime: number | null;
  release_date: string;
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average: number;
  genres: Array<{ id: number; name: string }>;
  credits?: {
    cast?: Array<{ name: string; order: number }>;
    crew?: Array<{ name: string; job: string }>;
  };
  videos?: {
    results?: Array<{ key: string; site: string; type: string; official?: boolean }>;
  };
  release_dates?: {
    results?: Array<{
      iso_3166_1: string;
      release_dates: Array<{ certification: string }>;
    }>;
  };
}

function slugify(title: string, tmdbId: number): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${base || "movie"}-${tmdbId}`;
}

export async function importTmdbMovieToFirestore(params: {
  tmdbId: number;
  featured?: boolean;
  autoScheduleShows?: boolean;
  targetCinemaIds?: string[];
}): Promise<{ movie: MovieDoc; scheduledShowsCount: number }> {
  const detail = await tmdbFetch<TmdbMovieDetailResponse>(
    `/movie/${params.tmdbId}?append_to_response=credits,videos,release_dates&language=en-US`
  );

  const genres = detail.genres?.map((g) => g.name) ?? ["Drama"];
  const palette = derivePaletteAndMoods(genres);

  const director =
    detail.credits?.crew?.find((c) => c.job === "Director")?.name ??
    "CINEVA Featured Director";
  const cast =
    detail.credits?.cast
      ?.slice()
      .sort((a, b) => a.order - b.order)
      .slice(0, 4)
      .map((c) => c.name) ?? ["Ensemble Cast"];

  const usCert =
    detail.release_dates?.results
      ?.find((r) => r.iso_3166_1 === "US")
      ?.release_dates?.find((rd) => rd.certification)?.certification || "PG-13";

  const ytTrailer =
    detail.videos?.results?.find(
      (v) => v.site === "YouTube" && v.type === "Trailer" && v.official
    ) ??
    detail.videos?.results?.find(
      (v) => v.site === "YouTube" && v.type === "Trailer"
    ) ??
    detail.videos?.results?.find((v) => v.site === "YouTube");

  const slug = slugify(detail.title, detail.id);
  const movieId = `mov_tmdb_${detail.id}`;
  const nowIso = new Date().toISOString();

  const posterUrl = detail.poster_path
    ? `${TMDB_IMG_POSTER}${detail.poster_path}`
    : "/posters/nocturne-in-amber.svg";
  const backdropUrl = detail.backdrop_path
    ? `${TMDB_IMG_BACKDROP}${detail.backdrop_path}`
    : posterUrl;
  const trailerUrl = ytTrailer
    ? `youtube://${ytTrailer.key}`
    : `cineva://reel/${slug}`;

  const tagline =
    detail.tagline?.trim() || `${detail.title} — Now Playing in 4K Laser.`;
  const synopsis =
    detail.overview?.trim() || "Live theatrical screening powered by TMDB.";

  const embedding = await generateEmbedding(
    buildMovieEmbeddingText({
      title: detail.title,
      tagline,
      synopsis,
      director,
      genres,
      moodTags: palette.moods,
    })
  );

  const movie: MovieDoc = {
    id: movieId,
    slug,
    title: detail.title,
    tagline,
    synopsis,
    director,
    cast,
    genres,
    moodTags: palette.moods,
    durationMinutes: detail.runtime && detail.runtime > 30 ? detail.runtime : 124,
    rating: usCert,
    releaseDate: detail.release_date
      ? new Date(detail.release_date).toISOString()
      : nowIso,
    posterUrl,
    backdropUrl,
    trailerUrl,
    accentColor: palette.accent,
    secondaryColor: palette.secondary,
    imdbScore: Number((detail.vote_average || 7.5).toFixed(1)),
    featured: params.featured ?? true,
    embedding,
    spoilerFreeSummary: `Live TMDB theatrical listing (${(
      detail.vote_average || 7.5
    ).toFixed(1)}/10): Directed by ${director}, ${detail.title} blends ${genres
      .slice(0, 2)
      .join(" and ")} storytelling for the big screen.`,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const db = getFirestoreDb();
  await db.collection(COLLECTIONS.movies).doc(movie.id).set(movie, { merge: true });

  // Seed a starter non-spoiler review if none exists yet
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
      authorName: "TMDB Audience Pulse",
      rating: Math.max(1, Math.min(10, Math.round(detail.vote_average || 8))),
      content: `${detail.title} delivers compelling ${genres[0]?.toLowerCase() ?? "cinematic"} atmosphere and memorable big-screen craftsmanship.`,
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
    const hasShowAlready = existingShows.some(
      (s) => s.movieId === movie.id && s.startTime >= nowIso
    );
    if (!hasShowAlready) {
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

          const showId = `shw_tmdb_${detail.id}_${sc.id}_d${d}`;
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

export async function syncNowPlayingFromTmdb(params: {
  limit?: number;
  autoScheduleShows?: boolean;
  targetCinemaIds?: string[];
}) {
  const limit = Math.min(10, Math.max(1, params.limit ?? 5));
  const nowPlaying = await fetchTmdbNowPlaying(1);
  const existingMovies = await listMovies();
  const existingIds = new Set(existingMovies.map((m) => m.id));

  const imported: MovieDoc[] = [];
  let totalScheduledShows = 0;

  for (const item of nowPlaying.slice(0, limit)) {
    const res = await importTmdbMovieToFirestore({
      tmdbId: item.id,
      featured: !existingIds.has(`mov_tmdb_${item.id}`),
      autoScheduleShows: params.autoScheduleShows ?? true,
      targetCinemaIds: params.targetCinemaIds,
    });
    imported.push(res.movie);
    totalScheduledShows += res.scheduledShowsCount;
  }

  return { imported, totalScheduledShows };
}
