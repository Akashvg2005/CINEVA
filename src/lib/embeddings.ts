/**
 * Cinema Semantic Embeddings & Personalized Recommendation Engine
 *
 * Uses OpenAI or Gemini embeddings when configured, and falls back to a
 * deterministic 64-dimensional hashed semantic cinema feature vector over
 * genres, mood tags, synopsis, director, and thematic keywords so cosine
 * similarity works identically offline or in CI.
 */

export const EMBEDDING_DIM = 64;

export const ALL_MOOD_TAGS = [
  "atmospheric",
  "melancholic",
  "slow-burn",
  "visual",
  "immersive",
  "tense",
  "epic",
  "cosmic",
  "dreamy",
  "nostalgic",
  "intimate",
  "musical",
  "sweeping",
  "poetic",
  "intense",
  "dark",
  "warm",
  "heartfelt",
  "quiet",
  "kinetic",
  "stylish",
  "neon",
  "eerie",
  "hypnotic",
  "uplifting",
  "thoughtful",
] as const;

const SYNONYM_BUCKETS: Record<string, string[]> = {
  atmospheric: ["moody", "noir", "fog", "shadow", "ambient", "visual", "cinematic"],
  tense: ["thriller", "suspense", "heist", "siege", "mystery", "intense"],
  cosmic: ["sci-fi", "orbital", "space", "horizon", "timeline", "future"],
  intimate: ["romance", "family", "quiet", "heartfelt", "character", "sisters"],
  musical: ["music", "orchestra", "cello", "radio", "pianist", "song", "acoustic"],
  kinetic: ["action", "cyberpunk", "fast-paced", "neon", "chase"],
  poetic: ["contemplative", "dreamy", "nostalgic", "oceanic", "gentle"],
  dark: ["noir", "eerie", "supernatural", "ash", "debt"],
};

function hashToken(token: string, seed = 0): number {
  let h = 2166136261 ^ seed;
  for (let i = 0; i < token.length; i++) {
    h ^= token.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function normalizeVector(vec: number[]): number[] {
  const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0));
  if (norm === 0) return vec.map(() => 0);
  return vec.map((v) => Number((v / norm).toFixed(6)));
}

export function computeLocalEmbedding(text: string): number[] {
  const vec = new Array<number>(EMBEDDING_DIM).fill(0);
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  for (const token of tokens) {
    const idx1 = hashToken(token, 17) % EMBEDDING_DIM;
    const idx2 = hashToken(token, 53) % EMBEDDING_DIM;
    const sign = hashToken(token, 97) % 2 === 0 ? 1 : -1;
    vec[idx1] += 1.0;
    vec[idx2] += 0.5 * sign;

    // Expand semantic neighborhood for mood/genre alignment
    for (const [bucket, related] of Object.entries(SYNONYM_BUCKETS)) {
      if (token === bucket || related.includes(token)) {
        const bIdx = hashToken(`bucket:${bucket}`, 131) % EMBEDDING_DIM;
        vec[bIdx] += 1.35;
      }
    }
  }

  return normalizeVector(vec);
}

export async function generateEmbedding(text: string): Promise<number[]> {
  const openAiKey = process.env.OPENAI_API_KEY;
  if (openAiKey && !openAiKey.startsWith("sk-...")) {
    try {
      const res = await fetch("https://api.openai.com/v1/embeddings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model: "text-embedding-3-small",
          input: text,
          dimensions: EMBEDDING_DIM,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          data?: Array<{ embedding: number[] }>;
        };
        const emb = data.data?.[0]?.embedding;
        if (emb && emb.length === EMBEDDING_DIM) {
          return normalizeVector(emb);
        }
      }
    } catch {
      // Fall back cleanly to local semantic embedding
    }
  }

  return computeLocalEmbedding(text);
}

export function buildMovieEmbeddingText(movie: {
  title: string;
  tagline: string;
  synopsis: string;
  director: string;
  genres: string[];
  moodTags: string[];
}): string {
  // Weight genres and mood tags strongly in the semantic text representation
  return [
    movie.title,
    movie.genres.join(" "),
    movie.genres.join(" "),
    movie.moodTags.join(" "),
    movie.moodTags.join(" "),
    movie.tagline,
    movie.synopsis,
    movie.director,
  ].join(" ");
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export interface RecommendableMovie {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  posterUrl: string;
  accentColor: string;
  secondaryColor: string;
  genres: string[];
  moodTags: string[];
  imdbScore: number;
  durationMinutes: number;
  rating: string;
  embedding: number[];
  synopsis: string;
  director: string;
}

export interface RecommendedMovieResult {
  movie: RecommendableMovie;
  score: number;
  matchPercent: number;
  reasons: string[];
}

export function rankRecommendedMovies(params: {
  candidates: RecommendableMovie[];
  watchedMovies: RecommendableMovie[];
  selectedMoods: string[];
  excludeWatched?: boolean;
}): RecommendedMovieResult[] {
  const { candidates, watchedMovies, selectedMoods, excludeWatched = false } = params;
  const watchedIds = new Set(watchedMovies.map((m) => m.id));

  // Build query vector from mood tags + centroid of watch history embeddings
  const queryVec = new Array<number>(EMBEDDING_DIM).fill(0);

  if (watchedMovies.length > 0) {
    for (const w of watchedMovies) {
      const emb =
        w.embedding.length === EMBEDDING_DIM
          ? w.embedding
          : computeLocalEmbedding(buildMovieEmbeddingText(w));
      for (let i = 0; i < EMBEDDING_DIM; i++) {
        queryVec[i] += emb[i] / watchedMovies.length;
      }
    }
  }

  if (selectedMoods.length > 0) {
    const moodVec = computeLocalEmbedding(
      `${selectedMoods.join(" ")} ${selectedMoods.join(" ")}`
    );
    const moodWeight = watchedMovies.length > 0 ? 1.3 : 1.0;
    for (let i = 0; i < EMBEDDING_DIM; i++) {
      queryVec[i] += moodVec[i] * moodWeight;
    }
  }

  const normalizedQuery = normalizeVector(queryVec);
  const hasSignal =
    watchedMovies.length > 0 || selectedMoods.length > 0;

  const scored = candidates
    .filter((m) => !(excludeWatched && watchedIds.has(m.id)))
    .map((movie) => {
      const emb =
        movie.embedding.length === EMBEDDING_DIM
          ? movie.embedding
          : computeLocalEmbedding(buildMovieEmbeddingText(movie));

      const sim = hasSignal ? cosineSimilarity(normalizedQuery, emb) : movie.imdbScore / 10;

      // Exact mood tag overlap bonus for transparent ranking
      const matchedMoods = movie.moodTags.filter((tag) =>
        selectedMoods.includes(tag)
      );
      const watchedGenres = new Set(watchedMovies.flatMap((w) => w.genres));
      const matchedGenres = movie.genres.filter((g) => watchedGenres.has(g));

      const finalScore =
        sim + matchedMoods.length * 0.14 + matchedGenres.length * 0.06;

      const reasons: string[] = [];
      if (matchedMoods.length > 0) {
        reasons.push(`Matches mood: ${matchedMoods.join(", ")}`);
      }
      if (watchedMovies.length > 0 && matchedGenres.length > 0) {
        reasons.push(`Similar to your ${matchedGenres.join(" / ")} history`);
      }
      if (reasons.length === 0) {
        reasons.push(
          hasSignal
            ? `Semantic affinity with your taste profile`
            : `Critically acclaimed (${movie.imdbScore.toFixed(1)}★)`
        );
      }

      const matchPercent = Math.min(
        99,
        Math.max(58, Math.round(55 + Math.max(0, finalScore) * 42))
      );

      return {
        movie,
        score: Number(finalScore.toFixed(4)),
        matchPercent,
        reasons,
      };
    });

  return scored.sort((a, b) => b.score - a.score);
}
