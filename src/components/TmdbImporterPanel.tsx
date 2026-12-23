"use client";

import { useState } from "react";
import { Download, Film, Loader2, RefreshCw, Search, Sparkles } from "lucide-react";

interface LiveMovieItem {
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

export function TmdbImporterPanel({
  onImported,
}: {
  onImported?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LiveMovieItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const runSearch = async (qOverride?: string) => {
    setLoading(true);
    setFeedback(null);
    try {
      const q = qOverride ?? query;
      const res = await fetch(
        `/api/live-movies/search${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || "Search failed.");
        return;
      }
      setResults(data.results ?? []);
      if ((data.results ?? []).length === 0) {
        setFeedback("No live movies found for that search.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSyncNowPlaying = async () => {
    setSyncing(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/live-movies/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 5, autoScheduleShows: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || "Sync failed.");
        return;
      }
      setFeedback(
        `Added ${data.importedCount} films with trailers and scheduled ${data.scheduledShowsCount} showtimes.`
      );
      onImported?.();
    } finally {
      setSyncing(false);
    }
  };

  const handleImportOne = async (item: LiveMovieItem) => {
    setImportingId(item.externalId);
    setFeedback(null);
    try {
      const res = await fetch("/api/live-movies/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: item.source,
          externalId: item.externalId,
          preview: item,
          featured: true,
          autoScheduleShows: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || "Import failed.");
        return;
      }
      setFeedback(
        `Imported "${data.movie.title}" (+${data.scheduledShowsCount} showtimes).`
      );
      onImported?.();
    } finally {
      setImportingId(null);
    }
  };

  return (
    <div className="cineva-panel rounded-3xl border-[var(--hairline)] p-6 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[var(--accent)]">
            <Sparkles className="h-3.5 w-3.5" />
            Live Theatrical Catalog
          </div>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Search and add current theatrical releases with official posters,
            trailers, and showtimes.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSyncNowPlaying}
          disabled={syncing}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:brightness-110 transition disabled:opacity-50"
        >
          {syncing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          Sync Latest Releases
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runSearch();
        }}
        className="flex flex-wrap gap-2"
      >
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search movies by title (e.g. Dune, Wicked, Avatar)..."
            className="w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface-2)] pl-9 pr-3 py-2 text-xs text-[var(--text)] placeholder:text-[#7c776f] focus:border-white/40 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-2)] px-4 py-2 text-xs font-medium text-[var(--text)] hover:bg-[#e8b86d]/14 transition disabled:opacity-50"
        >
          {loading ? "Loading..." : query.trim() ? "Search" : "Browse Top Releases"}
        </button>
      </form>

      {feedback && (
        <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-1)] px-3.5 py-2 text-xs text-[var(--text)]">
          {feedback}
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-2">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            Live Catalog ({results.length})
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((item) => (
              <div
                key={item.externalId}
                className="flex gap-3 rounded-xl border border-[var(--hairline)] bg-[var(--surface-1)] p-3"
              >
                <img
                  src={item.posterUrl}
                  alt={item.title}
                  className="h-20 w-14 rounded-lg object-cover shrink-0 bg-[var(--surface-1)]"
                />
                <div className="flex flex-1 flex-col justify-between min-w-0">
                  <div>
                    <h4 className="font-serif text-sm font-semibold text-[var(--text)] truncate">
                      {item.title}
                    </h4>
                    <div className="flex items-center gap-1.5 text-[10px] font-mono text-[var(--text-muted)] truncate">
                      <span>{item.genre}</span>
                      <span>•</span>
                      <span>{item.releaseDate?.slice(0, 4) || "Live"}</span>
                      {item.trailerUrl && (
                        <>
                          <span>•</span>
                          <span className="inline-flex items-center gap-0.5 text-[#6dbe8a]">
                            <Film className="h-2.5 w-2.5" /> Trailer
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={importingId === item.externalId}
                    onClick={() => handleImportOne(item)}
                    className="mt-2 inline-flex w-fit items-center gap-1 rounded-full border border-[var(--hairline)] bg-[var(--surface-2)] px-3 py-1 text-[11px] font-medium text-[var(--text)] hover:bg-[#e8b86d] hover:text-[var(--accent-ink)] transition disabled:opacity-50"
                  >
                    {importingId === item.externalId ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Download className="h-3 w-3" />
                    )}
                    Import & Schedule
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
