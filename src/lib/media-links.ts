export type TrailerKind = "youtube" | "vimeo" | "video" | "link" | "none";

export interface ParsedTrailer {
  kind: TrailerKind;
  raw: string;
  embedUrl: string | null;
  watchUrl: string | null;
  thumbnailUrl: string | null;
  youtubeId: string | null;
}

const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const IMDB_ID_RE = /\b(tt\d{6,10})\b/i;

export function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("youtube://")) {
    const candidate = trimmed.slice("youtube://".length).split(/[?&/]/)[0] ?? "";
    return YOUTUBE_ID_RE.test(candidate) ? candidate : null;
  }

  try {
    const url = new URL(trimmed);
    const host = url.hostname.replace(/^www\./, "").toLowerCase();

    if (host === "youtu.be") {
      const id = url.pathname.replace(/^\//, "").split("/")[0] ?? "";
      return YOUTUBE_ID_RE.test(id) ? id : null;
    }

    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      const v = url.searchParams.get("v");
      if (v && YOUTUBE_ID_RE.test(v)) return v;

      const parts = url.pathname.split("/").filter(Boolean);
      const markerIdx = parts.findIndex((p) =>
        ["embed", "shorts", "live", "v"].includes(p)
      );
      if (markerIdx !== -1 && parts[markerIdx + 1]) {
        const id = parts[markerIdx + 1];
        if (YOUTUBE_ID_RE.test(id)) return id;
      }
    }
  } catch {
    // Not a full URL
  }

  return null;
}

export function extractVimeoId(input: string): string | null {
  try {
    const url = new URL(input.trim());
    const host = url.hostname.replace(/^www\./, "").toLowerCase();
    if (host !== "vimeo.com" && host !== "player.vimeo.com") return null;
    const match = url.pathname.match(/\/(?:video\/)?(\d{6,12})/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

export function parseTrailerUrl(rawUrl: string | null | undefined): ParsedTrailer {
  const raw = (rawUrl ?? "").trim();
  if (!raw || raw.startsWith("cineva://")) {
    return {
      kind: "none",
      raw,
      embedUrl: null,
      watchUrl: null,
      thumbnailUrl: null,
      youtubeId: null,
    };
  }

  const youtubeId = extractYouTubeId(raw);
  if (youtubeId) {
    return {
      kind: "youtube",
      raw,
      embedUrl: `https://www.youtube.com/embed/${youtubeId}?autoplay=1&rel=0`,
      watchUrl: `https://www.youtube.com/watch?v=${youtubeId}`,
      thumbnailUrl: `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`,
      youtubeId,
    };
  }

  const vimeoId = extractVimeoId(raw);
  if (vimeoId) {
    return {
      kind: "vimeo",
      raw,
      embedUrl: `https://player.vimeo.com/video/${vimeoId}?autoplay=1`,
      watchUrl: `https://vimeo.com/${vimeoId}`,
      thumbnailUrl: null,
      youtubeId: null,
    };
  }

  const lower = raw.split("?")[0].toLowerCase();
  if (lower.endsWith(".mp4") || lower.endsWith(".webm") || lower.endsWith(".m4v")) {
    return {
      kind: "video",
      raw,
      embedUrl: raw,
      watchUrl: raw,
      thumbnailUrl: null,
      youtubeId: null,
    };
  }

  if (/^https?:\/\//i.test(raw)) {
    return {
      kind: "link",
      raw,
      embedUrl: null,
      watchUrl: raw,
      thumbnailUrl: null,
      youtubeId: null,
    };
  }

  return {
    kind: "none",
    raw,
    embedUrl: null,
    watchUrl: null,
    thumbnailUrl: null,
    youtubeId: null,
  };
}

/**
 * Normalizes a trailer link for storage while keeping existing `youtube://` compatibility.
 */
export function normalizeTrailerForStorage(input: string | null | undefined, slug: string): string {
  const trimmed = (input ?? "").trim();
  if (!trimmed) return `cineva://reel/${slug}`;

  const ytId = extractYouTubeId(trimmed);
  if (ytId) return `youtube://${ytId}`;

  return trimmed;
}

export function normalizeImdbInput(input: string | null | undefined): {
  imdbId: string | null;
  imdbUrl: string | null;
} {
  const trimmed = (input ?? "").trim();
  if (!trimmed) return { imdbId: null, imdbUrl: null };

  const idMatch = trimmed.match(IMDB_ID_RE);
  if (idMatch) {
    const imdbId = idMatch[1].toLowerCase();
    return {
      imdbId,
      imdbUrl: `https://www.imdb.com/title/${imdbId}/`,
    };
  }

  if (/^https?:\/\/(?:www\.|m\.)?imdb\.com\//i.test(trimmed)) {
    return {
      imdbId: null,
      imdbUrl: trimmed,
    };
  }

  return { imdbId: null, imdbUrl: null };
}

export function resolveMovieImdbUrl(movie: {
  imdbUrl?: string | null;
  imdbId?: string | null;
  title?: string;
}): string | null {
  if (movie.imdbUrl && /^https?:\/\//i.test(movie.imdbUrl)) {
    return movie.imdbUrl;
  }
  if (movie.imdbId) {
    return `https://www.imdb.com/title/${movie.imdbId}/`;
  }
  return null;
}

export function isValidOptionalMediaUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("/")) return true;
  if (trimmed.startsWith("youtube://")) return Boolean(extractYouTubeId(trimmed));
  try {
    const u = new URL(trimmed);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export function pickDefaultPosterPair(genres: string[]): {
  posterUrl: string;
  backdropUrl: string;
} {
  const g = genres.join(" ").toLowerCase();
  if (g.includes("sci-fi") || g.includes("space")) {
    return {
      posterUrl: "/posters/glass-meridian.svg",
      backdropUrl: "/backdrops/glass-meridian.svg",
    };
  }
  if (g.includes("cyberpunk") || g.includes("neon")) {
    return {
      posterUrl: "/posters/neon-requiem.svg",
      backdropUrl: "/backdrops/neon-requiem.svg",
    };
  }
  if (g.includes("action") || g.includes("historical")) {
    return {
      posterUrl: "/posters/cinder-crown.svg",
      backdropUrl: "/backdrops/cinder-crown.svg",
    };
  }
  if (g.includes("romance") || g.includes("music")) {
    return {
      posterUrl: "/posters/velvet-static.svg",
      backdropUrl: "/backdrops/velvet-static.svg",
    };
  }
  if (g.includes("adventure")) {
    return {
      posterUrl: "/posters/the-cartographers-sea.svg",
      backdropUrl: "/backdrops/the-cartographers-sea.svg",
    };
  }
  if (g.includes("mystery") || g.includes("supernatural") || g.includes("horror")) {
    return {
      posterUrl: "/posters/emerald-solstice.svg",
      backdropUrl: "/backdrops/emerald-solstice.svg",
    };
  }
  if (g.includes("family")) {
    return {
      posterUrl: "/posters/paper-lanterns-kyoto.svg",
      backdropUrl: "/backdrops/paper-lanterns-kyoto.svg",
    };
  }
  return {
    posterUrl: "/posters/nocturne-in-amber.svg",
    backdropUrl: "/backdrops/nocturne-in-amber.svg",
  };
}
