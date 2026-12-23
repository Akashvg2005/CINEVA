"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Film,
  ImageIcon,
  Link2,
  Loader2,
  Monitor,
  Play,
  Sparkles,
  Star,
} from "lucide-react";
import { normalizeImdbInput, parseTrailerUrl } from "@/lib/media-links";

export interface ScreenOption {
  id: string;
  name: string;
  format: string;
  seatCount: number;
  cinemaName: string;
}

function defaultStartLocal(): string {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  d.setHours(19, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function CreateMovieMarketingForm({
  screens,
  endpoint = "/api/theater/movies",
  accent = "sky",
  onCreated,
}: {
  screens: ScreenOption[];
  endpoint?: "/api/theater/movies" | "/api/admin/movies";
  accent?: "sky" | "amber";
  onCreated: (message: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [tagline, setTagline] = useState("");
  const [synopsis, setSynopsis] = useState("");
  const [director, setDirector] = useState("");
  const [cast, setCast] = useState("Ensemble Cast");
  const [genres, setGenres] = useState("Drama, Thriller");
  const [moods, setMoods] = useState("atmospheric, visual");
  const [durationMinutes, setDurationMinutes] = useState(128);
  const [rating, setRating] = useState("PG-13");
  const [releaseDate, setReleaseDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [accentColor, setAccentColor] = useState("#E5A94C");
  const [featured, setFeatured] = useState(true);

  // Marketing & media links
  const [trailerUrl, setTrailerUrl] = useState("");
  const [imdbInput, setImdbInput] = useState("");
  const [imdbScore, setImdbScore] = useState(8.1);
  const [posterUrl, setPosterUrl] = useState("");
  const [backdropUrl, setBackdropUrl] = useState("");

  // Preferred screens assignment
  const [selectedScreenIds, setSelectedScreenIds] = useState<string[]>([]);
  const [initialStartLocal, setInitialStartLocal] = useState(defaultStartLocal);
  const [initialFormat, setInitialFormat] = useState("Dolby Atmos");
  const [initialLanguage, setInitialLanguage] = useState("English");
  const [stdPrice, setStdPrice] = useState(15);
  const [premPrice, setPremPrice] = useState(21);
  const [vipPrice, setVipPrice] = useState(30);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trailerPreview = useMemo(() => parseTrailerUrl(trailerUrl), [trailerUrl]);
  const imdbPreview = useMemo(() => normalizeImdbInput(imdbInput), [imdbInput]);

  const toggleScreen = (id: string) => {
    setSelectedScreenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (trailerUrl.trim() && trailerPreview.kind === "none") {
      setError("Enter a valid YouTube, Vimeo, MP4/WebM, or https:// trailer link.");
      return;
    }

    if (imdbInput.trim() && !imdbPreview.imdbUrl) {
      setError("IMDb field must be an imdb.com URL or an IMDb ID like tt1234567.");
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        title: title.trim(),
        tagline: tagline.trim(),
        synopsis: synopsis.trim(),
        director: director.trim(),
        cast: cast
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        genres: genres
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        moodTags: moods
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean),
        durationMinutes: Number(durationMinutes) || 120,
        rating: rating.trim() || "PG-13",
        releaseDate,
        posterUrl: posterUrl.trim() || undefined,
        backdropUrl: backdropUrl.trim() || undefined,
        trailerUrl: trailerUrl.trim() || undefined,
        imdbUrl: imdbInput.trim() || undefined,
        imdbScore: Math.min(10, Math.max(0, Number(imdbScore) || 0)),
        accentColor,
        secondaryColor: "#12121f",
        featured,
      };

      if (endpoint === "/api/theater/movies" && selectedScreenIds.length > 0) {
        const parsedDate = new Date(initialStartLocal);
        if (Number.isNaN(parsedDate.getTime())) {
          setError("Please choose a valid initial screening date & time.");
          setSubmitting(false);
          return;
        }
        payload.preferredScreenIds = selectedScreenIds;
        payload.initialStartTime = parsedDate.toISOString();
        payload.initialFormat = initialFormat.trim() || "2D";
        payload.initialLanguage = initialLanguage.trim() || "English";
        payload.priceTiers = {
          STANDARD: Math.max(100, Math.round((Number(stdPrice) || 15) * 100)),
          PREMIUM: Math.max(100, Math.round((Number(premPrice) || 21) * 100)),
          VIP: Math.max(100, Math.round((Number(vipPrice) || 30) * 100)),
        };
      }

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Could not publish movie.");
        return;
      }

      setTitle("");
      setTagline("");
      setSynopsis("");
      setDirector("");
      setTrailerUrl("");
      setImdbInput("");
      setPosterUrl("");
      setBackdropUrl("");
      setSelectedScreenIds([]);

      const count = Number(json.scheduledCount ?? 0);
      onCreated(
        count > 0
          ? `Published "${json.movie?.title ?? title}" and scheduled on ${count} preferred screen${count > 1 ? "s" : ""}.`
          : `Published "${json.movie?.title ?? title}" to the catalog.`
      );
    } catch {
      setError("Network error while publishing movie.");
    } finally {
      setSubmitting(false);
    }
  };

  const primaryBtnClass =
    accent === "amber"
      ? "bg-[var(--accent)] text-[var(--accent-ink)] hover:brightness-110 shadow-black/10"
      : "bg-[var(--accent)] text-[var(--accent-ink)] hover:brightness-110 shadow-black/10";

  return (
    <form
      onSubmit={handleSubmit}
      className="cineva-panel rounded-3xl p-6 space-y-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.25em] text-[var(--accent)]">
            <Film className="h-3.5 w-3.5" />
            Add Movie & Marketing Kit
          </div>
          <h3 className="mt-1 font-serif text-2xl font-semibold text-[var(--text)]">
            Publish a Film to Preferred Screens
          </h3>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Attach an official Trailer link and IMDb page so moviegoers discover
            and trust the screening immediately.
          </p>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--hairline)] bg-[var(--surface-1)] px-3 py-1.5 text-xs text-[var(--text-muted)]">
          <input
            type="checkbox"
            checked={featured}
            onChange={(e) => setFeatured(e.target.checked)}
            className="accent-[var(--accent)]"
          />
          <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
          Spotlight on Hero
        </label>
      </div>

      {error && (
        <div className="rounded-xl border border-[#e07a7a]/40 bg-[#e07a7a]/15 px-4 py-2.5 text-xs text-[#e07a7a]">
          {error}
        </div>
      )}

      {/* Core Film Info */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-1.5">
          <label className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--text-muted)]">
            Movie Title *
          </label>
          <input
            type="text"
            required
            placeholder="e.g. Midnight Express"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="cineva-input w-full rounded-xl px-3.5 py-2.5 text-xs"
          />
        </div>

        <div className="space-y-1.5">
          <label className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--text-muted)]">
            Director *
          </label>
          <input
            type="text"
            required
            placeholder="e.g. Denis Villeneuve"
            value={director}
            onChange={(e) => setDirector(e.target.value)}
            className="cineva-input w-full rounded-xl px-3.5 py-2.5 text-xs"
          />
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <label className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--text-muted)]">
            Marketing Tagline *
          </label>
          <input
            type="text"
            required
            placeholder="One crisp line displayed on cards and hero spotlight"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            className="cineva-input w-full rounded-xl px-3.5 py-2.5 text-xs"
          />
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <label className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--text-muted)]">
            Synopsis *
          </label>
          <textarea
            required
            rows={3}
            placeholder="Compelling spoiler-free synopsis..."
            value={synopsis}
            onChange={(e) => setSynopsis(e.target.value)}
            className="cineva-input w-full rounded-xl px-3.5 py-2.5 text-xs"
          />
        </div>

        <div className="space-y-1.5">
          <label className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--text-muted)]">
            Cast (comma-separated)
          </label>
          <input
            type="text"
            value={cast}
            onChange={(e) => setCast(e.target.value)}
            className="cineva-input w-full rounded-xl px-3.5 py-2 text-xs"
          />
        </div>

        <div className="space-y-1.5">
          <label className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--text-muted)]">
            Genres (comma-separated)
          </label>
          <input
            type="text"
            value={genres}
            onChange={(e) => setGenres(e.target.value)}
            className="cineva-input w-full rounded-xl px-3.5 py-2 text-xs"
          />
        </div>

        <div className="grid grid-cols-3 gap-2.5 md:col-span-2 sm:grid-cols-5">
          <label className="space-y-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
            Runtime (m)
            <input
              type="number"
              min={40}
              max={360}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="cineva-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
            />
          </label>
          <label className="space-y-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
            Rating
            <input
              type="text"
              value={rating}
              onChange={(e) => setRating(e.target.value)}
              className="cineva-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
            />
          </label>
          <label className="space-y-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
            Release Date
            <input
              type="date"
              value={releaseDate}
              onChange={(e) => setReleaseDate(e.target.value)}
              className="cineva-input mt-1 w-full rounded-xl px-2.5 py-2 text-xs"
            />
          </label>
          <label className="space-y-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
            Moods
            <input
              type="text"
              value={moods}
              onChange={(e) => setMoods(e.target.value)}
              className="cineva-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
            />
          </label>
          <label className="space-y-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
            Theme Color
            <input
              type="color"
              value={accentColor}
              onChange={(e) => setAccentColor(e.target.value)}
              className="mt-1 h-[34px] w-full cursor-pointer rounded-xl border border-[var(--hairline)] bg-[var(--surface-2)] p-1"
            />
          </label>
        </div>
      </div>

      {/* Marketing & Discovery Links (Trailer + IMDb + Artwork) */}
      <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface-2)] p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--accent)]">
            <Link2 className="h-3.5 w-3.5" />
            Marketing Links · Trailer &amp; IMDb
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            YouTube, Vimeo, direct MP4, or IMDb ID / URL supported
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
              <Play className="h-3 w-3 text-[var(--accent)]" />
              Official Trailer URL
            </label>
            <input
              type="url"
              placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
              value={trailerUrl}
              onChange={(e) => setTrailerUrl(e.target.value)}
              className="cineva-input w-full rounded-xl px-3.5 py-2.5 text-xs"
            />
            {trailerUrl.trim() && (
              <div className="flex items-center gap-2 text-[11px]">
                {trailerPreview.kind !== "none" ? (
                  <span className="inline-flex items-center gap-1 text-[#6dbe8a]">
                    <CheckCircle2 className="h-3 w-3" />
                    Detected {trailerPreview.kind.toUpperCase()} trailer
                  </span>
                ) : (
                  <span className="text-[#e07a7a]">Invalid trailer link</span>
                )}
              </div>
            )}
            {trailerPreview.thumbnailUrl && (
              <div className="mt-2 flex items-center gap-3 rounded-xl border border-[var(--hairline)] bg-[var(--surface-1)] p-2">
                <img
                  src={trailerPreview.thumbnailUrl}
                  alt="Trailer thumbnail preview"
                  className="h-12 w-20 rounded-lg object-cover"
                />
                <span className="text-[11px] text-[var(--text-muted)]">
                  Live YouTube trailer preview ready for guests.
                </span>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
              <Star className="h-3 w-3 text-[var(--accent)]" />
              IMDb Link or ID + Rating
            </label>
            <div className="grid grid-cols-[1fr_92px] gap-2">
              <input
                type="text"
                placeholder="https://www.imdb.com/title/tt... or tt1234567"
                value={imdbInput}
                onChange={(e) => setImdbInput(e.target.value)}
                className="cineva-input w-full rounded-xl px-3.5 py-2.5 text-xs"
              />
              <input
                type="number"
                step="0.1"
                min={0}
                max={10}
                value={imdbScore}
                onChange={(e) => setImdbScore(Number(e.target.value))}
                title="IMDb Rating (0-10)"
                className="cineva-input rounded-xl px-2.5 py-2.5 text-xs font-mono text-[var(--accent)]"
              />
            </div>
            {imdbInput.trim() && (
              <div className="text-[11px]">
                {imdbPreview.imdbUrl ? (
                  <a
                    href={imdbPreview.imdbUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {imdbPreview.imdbUrl}
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                ) : (
                  <span className="text-[#e07a7a]">
                    Use an imdb.com URL or ID like tt15239678
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
              <ImageIcon className="h-3 w-3" />
              Poster Image URL (optional)
            </label>
            <input
              type="url"
              placeholder="https://... (auto-assigned stylish artwork if blank)"
              value={posterUrl}
              onChange={(e) => setPosterUrl(e.target.value)}
              className="cineva-input w-full rounded-xl px-3.5 py-2 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
              <ImageIcon className="h-3 w-3" />
              Backdrop Banner URL (optional)
            </label>
            <input
              type="url"
              placeholder="https://... (defaults to poster or themed frame)"
              value={backdropUrl}
              onChange={(e) => setBackdropUrl(e.target.value)}
              className="cineva-input w-full rounded-xl px-3.5 py-2 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Preferred Screens Assignment (Theater Owner Flow) */}
      {endpoint === "/api/theater/movies" && (
        <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface-1)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--accent)]">
              <Monitor className="h-3.5 w-3.5" />
              Assign to Preferred Screens (Optional)
            </div>
            <span className="font-mono text-[11px] text-[var(--text-muted)]">
              {selectedScreenIds.length} selected
            </span>
          </div>

          {screens.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              No auditorium screens yet. Create a theater or screen in the
              Theaters &amp; Screens tab first.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {screens.map((sc) => {
                const checked = selectedScreenIds.includes(sc.id);
                return (
                  <label
                    key={sc.id}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs transition ${
                      checked
                        ? "border-[var(--accent)] bg-[var(--surface-2)] text-[var(--text)]"
                        : "border-[var(--hairline)] bg-[var(--surface-1)] text-[var(--text-muted)] hover:border-white/20"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleScreen(sc.id)}
                        className="accent-[var(--accent)] shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-medium truncate">{sc.name}</div>
                        <div className="text-[10px] text-[var(--text-muted)] truncate">
                          {sc.cinemaName} · {sc.format}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-[10px] text-[var(--text-muted)] shrink-0">
                      {sc.seatCount} seats
                    </span>
                  </label>
                );
              })}
            </div>
          )}

          {selectedScreenIds.length > 0 && (
            <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-6">
              <label className="col-span-2 space-y-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                Opening Showtime
                <input
                  type="datetime-local"
                  value={initialStartLocal}
                  onChange={(e) => setInitialStartLocal(e.target.value)}
                  className="cineva-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
                />
              </label>
              <label className="space-y-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                Format
                <input
                  type="text"
                  value={initialFormat}
                  onChange={(e) => setInitialFormat(e.target.value)}
                  className="cineva-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
                />
              </label>
              <label className="space-y-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                Language
                <input
                  type="text"
                  value={initialLanguage}
                  onChange={(e) => setInitialLanguage(e.target.value)}
                  className="cineva-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
                />
              </label>
              <label className="space-y-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                STD ($)
                <input
                  type="number"
                  min={1}
                  value={stdPrice}
                  onChange={(e) => setStdPrice(Number(e.target.value))}
                  className="cineva-input mt-1 w-full rounded-xl px-2.5 py-2 text-xs"
                />
              </label>
              <label className="space-y-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                PREM / VIP ($)
                <div className="mt-1 grid grid-cols-2 gap-1">
                  <input
                    type="number"
                    min={1}
                    value={premPrice}
                    onChange={(e) => setPremPrice(Number(e.target.value))}
                    title="Premium price"
                    className="cineva-input w-full rounded-lg px-2 py-2 text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    value={vipPrice}
                    onChange={(e) => setVipPrice(Number(e.target.value))}
                    title="VIP price"
                    className="cineva-input w-full rounded-lg px-2 py-2 text-xs"
                  />
                </div>
              </label>
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-end gap-3">
        <button
          type="submit"
          disabled={submitting}
          className={`inline-flex items-center gap-2 rounded-full px-7 py-3 text-xs font-semibold shadow-lg transition disabled:opacity-50 ${primaryBtnClass}`}
        >
          {submitting ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Publishing...
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5" />
              {selectedScreenIds.length > 0
                ? `Publish Movie & Schedule (${selectedScreenIds.length})`
                : "Publish Movie to Catalog"}
            </>
          )}
        </button>
      </div>
    </form>
  );
}
