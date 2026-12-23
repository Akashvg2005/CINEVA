"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Building2,
  CalendarPlus,
  DollarSign,
  ExternalLink,
  Film,
  Link2,
  Loader2,
  Monitor,
  Play,
  Save,
  Star,
  Ticket,
  Trash2,
  X,
} from "lucide-react";
import { formatCents } from "@/lib/format";
import { parseTrailerUrl, resolveMovieImdbUrl } from "@/lib/media-links";
import { CreateMovieMarketingForm } from "./CreateMovieMarketingForm";
import { TheaterSetupPanel } from "./TheaterSetupPanel";
import { TmdbImporterPanel } from "./TmdbImporterPanel";

interface TheaterOverview {
  role: string;
  cinemas: Array<{ id: string; name: string; city: string; address: string }>;
  screens: Array<{
    id: string;
    cinemaId: string;
    name: string;
    format: string;
    seatCount: number;
    cinema: { name: string };
  }>;
  movies: Array<{
    id: string;
    slug: string;
    title: string;
    director: string;
    genres: string[];
    durationMinutes: number;
    rating: string;
    accentColor: string;
    posterUrl: string;
    trailerUrl: string;
    imdbUrl: string | null;
    imdbScore: number;
    featured: boolean;
  }>;
  shows: Array<{
    id: string;
    movieId: string;
    screenId: string;
    startTime: string;
    format: string;
    language: string;
    priceTiers: { STANDARD: number; PREMIUM: number; VIP: number };
    movieTitle: string;
    movieSlug: string;
    accentColor: string;
    screenName: string;
    cinemaName: string;
    soldSeats: number;
  }>;
  owners: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    managedCinemaIds: string[];
  }>;
  stats: {
    totalRevenueCents: number;
    totalTicketsSold: number;
    totalShows: number;
    totalScreens: number;
  };
}

interface ShowDraft {
  startTimeLocal: string;
  format: string;
  language: string;
  STANDARD: number;
  PREMIUM: number;
  VIP: number;
}

function toDatetimeLocalValue(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function TheaterPortalClient() {
  const [data, setData] = useState<TheaterOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"screenings" | "movies" | "venues">("screenings");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cinemaFilter, setCinemaFilter] = useState("ALL");

  // Schedule new screening state
  const [movieId, setMovieId] = useState("");
  const [screenId, setScreenId] = useState("");
  const [startLocal, setStartLocal] = useState(() => {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    d.setHours(19, 30, 0, 0);
    return toDatetimeLocalValue(d.toISOString());
  });
  const [format, setFormat] = useState("IMAX");
  const [language, setLanguage] = useState("English");
  const [stdPrice, setStdPrice] = useState(16);
  const [premPrice, setPremPrice] = useState(22);
  const [vipPrice, setVipPrice] = useState(32);

  const [schedulingShow, setSchedulingShow] = useState(false);
  const [savingShowId, setSavingShowId] = useState<string | null>(null);
  const [deletingShowId, setDeletingShowId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, ShowDraft>>({});

  // Quick edit marketing modal state
  const [editingMovie, setEditingMovie] = useState<TheaterOverview["movies"][number] | null>(null);
  const [editTrailer, setEditTrailer] = useState("");
  const [editImdb, setEditImdb] = useState("");
  const [editScore, setEditScore] = useState(8.0);
  const [savingMarketing, setSavingMarketing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/theater/overview", { cache: "no-store" });
      if (!res.ok) return;
      const json: TheaterOverview = await res.json();
      setData(json);
      setMovieId((p) =>
        p && json.movies.some((m) => m.id === p) ? p : (json.movies[0]?.id ?? "")
      );
      setScreenId((p) =>
        p && json.screens.some((s) => s.id === p) ? p : (json.screens[0]?.id ?? "")
      );

      const nextDrafts: Record<string, ShowDraft> = {};
      for (const sh of json.shows) {
        nextDrafts[sh.id] = {
          startTimeLocal: toDatetimeLocalValue(sh.startTime),
          format: sh.format,
          language: sh.language,
          STANDARD: Math.round((sh.priceTiers?.STANDARD ?? 1500) / 100),
          PREMIUM: Math.round((sh.priceTiers?.PREMIUM ?? 2100) / 100),
          VIP: Math.round((sh.priceTiers?.VIP ?? 2900) / 100),
        };
      }
      setDrafts(nextDrafts);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  const notifyOk = (msg: string) => {
    setErrorMsg(null);
    setStatusMsg(msg);
  };

  const filteredShows = useMemo(() => {
    if (!data) return [];
    if (cinemaFilter === "ALL") return data.shows;
    return data.shows.filter((s) => s.cinemaName === cinemaFilter);
  }, [data, cinemaFilter]);

  const handleScheduleShow = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);

    if (!movieId || !screenId) {
      setErrorMsg("Select both a movie and an auditorium screen.");
      return;
    }

    const parsedDate = new Date(startLocal);
    if (!startLocal || Number.isNaN(parsedDate.getTime())) {
      setErrorMsg("Please enter a valid date and time.");
      return;
    }

    setSchedulingShow(true);
    try {
      const res = await fetch("/api/theater/shows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movieId,
          screenId,
          startTime: parsedDate.toISOString(),
          format: format.trim() || "IMAX",
          language: language.trim() || "English",
          priceTiers: {
            STANDARD: Math.max(100, Math.round((Number(stdPrice) || 1) * 100)),
            PREMIUM: Math.max(100, Math.round((Number(premPrice) || 1) * 100)),
            VIP: Math.max(100, Math.round((Number(vipPrice) || 1) * 100)),
          },
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(d.error || "Could not schedule screening.");
        return;
      }
      notifyOk("New screening published and live for booking.");
      await loadData();
    } catch {
      setErrorMsg("Network error while scheduling screening.");
    } finally {
      setSchedulingShow(false);
    }
  };

  const handleSaveShow = async (showId: string) => {
    const draft = drafts[showId];
    if (!draft) return;
    setStatusMsg(null);
    setErrorMsg(null);
    const parsedDate = new Date(draft.startTimeLocal);
    if (!draft.startTimeLocal || Number.isNaN(parsedDate.getTime())) {
      setErrorMsg("Please enter a valid screening date and time.");
      return;
    }

    setSavingShowId(showId);
    try {
      const res = await fetch("/api/theater/shows", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          showId,
          startTime: parsedDate.toISOString(),
          format: draft.format.trim() || "2D",
          language: draft.language.trim() || "English",
          priceTiers: {
            STANDARD: Math.max(100, Math.round((Number(draft.STANDARD) || 1) * 100)),
            PREMIUM: Math.max(100, Math.round((Number(draft.PREMIUM) || 1) * 100)),
            VIP: Math.max(100, Math.round((Number(draft.VIP) || 1) * 100)),
          },
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(d.error || "Could not update screening.");
        return;
      }
      notifyOk("Screening timing & pricing updated.");
      await loadData();
    } catch {
      setErrorMsg("Network error while saving changes.");
    } finally {
      setSavingShowId(null);
    }
  };

  const handleDeleteShow = async (showId: string) => {
    setStatusMsg(null);
    setErrorMsg(null);
    setDeletingShowId(showId);
    try {
      const res = await fetch("/api/theater/shows", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ showId }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(d.error || "Could not remove screening.");
        return;
      }
      notifyOk("Screening removed.");
      await loadData();
    } catch {
      setErrorMsg("Network error while removing screening.");
    } finally {
      setDeletingShowId(null);
    }
  };

  const openMarketingEdit = (movie: TheaterOverview["movies"][number]) => {
    setEditingMovie(movie);
    const parsedTrailer = parseTrailerUrl(movie.trailerUrl);
    setEditTrailer(parsedTrailer.watchUrl ?? (movie.trailerUrl.startsWith("cineva://") ? "" : movie.trailerUrl));
    setEditImdb(movie.imdbUrl ?? "");
    setEditScore(movie.imdbScore ?? 8.0);
  };

  const handleSaveMarketing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMovie) return;
    setSavingMarketing(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/theater/movies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movieId: editingMovie.id,
          trailerUrl: editTrailer.trim(),
          imdbUrl: editImdb.trim(),
          imdbScore: Number(editScore),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json.error || "Could not update marketing links.");
        return;
      }
      setEditingMovie(null);
      notifyOk(`Updated trailer & IMDb links for "${editingMovie.title}".`);
      await loadData();
    } finally {
      setSavingMarketing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-28 text-[var(--text-muted)] gap-2 text-sm">
        <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
        Loading theater studio...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="cineva-panel rounded-2xl p-8 text-center text-[var(--text-muted)]">
        Unable to load theater portal data.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="cineva-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--text-muted)]">
            <span>Theaters</span>
            <Building2 className="h-4 w-4 text-[var(--accent)]" />
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold text-[var(--text)]">
            {data.cinemas.length}
          </div>
          <p className="mt-1 text-[11px] text-[var(--text-muted)] truncate">
            {data.cinemas.map((c) => c.name).join(", ") || "None yet"}
          </p>
        </div>

        <div className="cineva-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--text-muted)]">
            <span>Screens</span>
            <Monitor className="h-4 w-4 text-[var(--accent)]" />
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold text-[var(--text)]">
            {data.stats.totalScreens}
          </div>
          <p className="mt-1 text-[11px] text-[var(--text-muted)]">
            {data.screens.reduce((s, sc) => s + sc.seatCount, 0)} total seats
          </p>
        </div>

        <div className="cineva-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--text-muted)]">
            <span>Showtimes</span>
            <Ticket className="h-4 w-4 text-[#6dbe8a]" />
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold text-[var(--text)]">
            {data.stats.totalShows}
          </div>
          <p className="mt-1 text-[11px] text-[var(--text-muted)]">
            {data.movies.length} movies in catalog
          </p>
        </div>

        <div className="cineva-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--text-muted)]">
            <span>Revenue</span>
            <DollarSign className="h-4 w-4 text-[var(--accent)]" />
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold text-[var(--text)]">
            {formatCents(data.stats.totalRevenueCents)}
          </div>
          <p className="mt-1 text-[11px] text-[var(--text-muted)]">
            {data.stats.totalTicketsSold} tickets sold
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--hairline)] pb-4">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["screenings", "Screenings & Timings", CalendarPlus],
              ["movies", "Movies & Marketing", Film],
              ["venues", "Theaters, Screens & Owners", Building2],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition ${
                tab === id
                  ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold shadow-lg shadow-black/10"
                  : "border border-[var(--hairline)] bg-[var(--surface-1)] text-[var(--text-muted)] hover:bg-white/[0.08] hover:text-[var(--text)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {(statusMsg || errorMsg) && (
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs ${
              errorMsg
                ? "border-[#e07a7a]/40 bg-[#e07a7a]/15 text-[#e07a7a]"
                : "border-[#6dbe8a]/35 bg-[#6dbe8a]/15 text-[#6dbe8a]"
            }`}
          >
            <span>{errorMsg || statusMsg}</span>
            <button
              type="button"
              onClick={() => {
                setStatusMsg(null);
                setErrorMsg(null);
              }}
              aria-label="Dismiss notification"
              className="opacity-70 hover:opacity-100"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>

      {/* TAB 1: Screenings */}
      {tab === "screenings" && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-serif text-2xl text-[var(--text)]">
                Scheduled Screenings ({filteredShows.length})
              </h2>
              {data.cinemas.length > 1 && (
                <select
                  value={cinemaFilter}
                  onChange={(e) => setCinemaFilter(e.target.value)}
                  className="cineva-input rounded-full px-3.5 py-1.5 text-xs"
                >
                  <option value="ALL">All Theaters</option>
                  {data.cinemas.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {filteredShows.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-[var(--hairline)] p-10 text-center space-y-2 text-sm text-[var(--text-muted)]">
                <p className="font-serif text-xl text-[var(--text)]">No screenings yet</p>
                <p className="text-xs">
                  Use the scheduler on the right or add a movie in the Movies &amp;
                  Marketing tab.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredShows.map((sh) => {
                  const draft = drafts[sh.id];
                  if (!draft) return null;
                  return (
                    <div
                      key={sh.id}
                      className="cineva-panel rounded-2xl p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: sh.accentColor }}
                            />
                            <h3 className="font-serif text-lg font-semibold text-[var(--text)]">
                              {sh.movieTitle}
                            </h3>
                          </div>
                          <p className="text-xs text-[var(--text-muted)]">
                            {sh.cinemaName} · {sh.screenName} ·{" "}
                            <span className="font-mono text-[var(--text-muted)]">
                              {sh.soldSeats} sold
                            </span>
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <Link
                            href={`/shows/${sh.id}`}
                            className="inline-flex items-center gap-1 rounded-full border border-[var(--hairline)] bg-[var(--surface-1)] px-3 py-1 text-xs text-[var(--text)] hover:bg-[#e8b86d]/[0.08] transition"
                          >
                            <ExternalLink className="h-3 w-3" /> Seats
                          </Link>
                          <button
                            type="button"
                            disabled={savingShowId === sh.id}
                            onClick={() => handleSaveShow(sh.id)}
                            className="inline-flex items-center gap-1 rounded-full border border-[var(--accent)] bg-[var(--surface-2)] px-3 py-1 text-xs font-medium text-[var(--accent)] hover:bg-[var(--surface-2)] transition disabled:opacity-50"
                          >
                            {savingShowId === sh.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Save className="h-3 w-3" />
                            )}
                            Save
                          </button>
                          <button
                            type="button"
                            disabled={deletingShowId === sh.id}
                            onClick={() => handleDeleteShow(sh.id)}
                            title="Cancel screening"
                            className="inline-flex items-center gap-1 rounded-full border border-[#e07a7a]/40 bg-[#e07a7a]/15 px-2.5 py-1 text-xs text-[#e07a7a] hover:bg-rose-500/20 transition disabled:opacity-50"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-6 text-xs">
                        <label className="col-span-2 flex flex-col gap-1 font-mono text-[10px] text-[var(--text-muted)]">
                          START TIME
                          <input
                            type="datetime-local"
                            value={draft.startTimeLocal}
                            onChange={(e) =>
                              setDrafts((p) => ({
                                ...p,
                                [sh.id]: { ...draft, startTimeLocal: e.target.value },
                              }))
                            }
                            className="cineva-input rounded-lg px-2.5 py-1.5 text-xs"
                          />
                        </label>
                        <label className="flex flex-col gap-1 font-mono text-[10px] text-[var(--text-muted)]">
                          FORMAT
                          <input
                            type="text"
                            value={draft.format}
                            onChange={(e) =>
                              setDrafts((p) => ({
                                ...p,
                                [sh.id]: { ...draft, format: e.target.value },
                              }))
                            }
                            className="cineva-input rounded-lg px-2.5 py-1.5 text-xs"
                          />
                        </label>
                        <label className="flex flex-col gap-1 font-mono text-[10px] text-[var(--text-muted)]">
                          LANG
                          <input
                            type="text"
                            value={draft.language}
                            onChange={(e) =>
                              setDrafts((p) => ({
                                ...p,
                                [sh.id]: { ...draft, language: e.target.value },
                              }))
                            }
                            className="cineva-input rounded-lg px-2.5 py-1.5 text-xs"
                          />
                        </label>
                        <label className="flex flex-col gap-1 font-mono text-[10px] text-[var(--text-muted)]">
                          STD ($)
                          <input
                            type="number"
                            min={1}
                            value={draft.STANDARD}
                            onChange={(e) =>
                              setDrafts((p) => ({
                                ...p,
                                [sh.id]: { ...draft, STANDARD: Number(e.target.value) },
                              }))
                            }
                            className="cineva-input rounded-lg px-2.5 py-1.5 text-xs"
                          />
                        </label>
                        <label className="flex flex-col gap-1 font-mono text-[10px] text-[var(--text-muted)]">
                          VIP ($)
                          <input
                            type="number"
                            min={1}
                            value={draft.VIP}
                            onChange={(e) =>
                              setDrafts((p) => ({
                                ...p,
                                [sh.id]: { ...draft, VIP: Number(e.target.value) },
                              }))
                            }
                            className="cineva-input rounded-lg px-2.5 py-1.5 text-xs"
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <form
            onSubmit={handleScheduleShow}
            className="cineva-panel h-fit rounded-3xl p-6 space-y-4"
          >
            <h3 className="flex items-center gap-2 font-serif text-xl text-[var(--text)]">
              <CalendarPlus className="h-4 w-4 text-[var(--accent)]" />
              Quick Schedule Showtime
            </h3>

            <label className="block space-y-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
              Movie
              <select
                value={movieId}
                onChange={(e) => setMovieId(e.target.value)}
                className="cineva-input mt-1 w-full rounded-xl px-3 py-2.5 text-xs"
              >
                {data.movies.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title} ({m.durationMinutes}m)
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
              Preferred Screen
              <select
                value={screenId}
                onChange={(e) => setScreenId(e.target.value)}
                className="cineva-input mt-1 w-full rounded-xl px-3 py-2.5 text-xs"
              >
                {data.screens.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.cinema.name} — {sc.name} ({sc.seatCount} seats)
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
              Date &amp; Time
              <input
                type="datetime-local"
                required
                value={startLocal}
                onChange={(e) => setStartLocal(e.target.value)}
                className="cineva-input mt-1 w-full rounded-xl px-3 py-2.5 text-xs"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                placeholder="Format (IMAX, 2D)"
                className="cineva-input rounded-xl px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                placeholder="Language"
                className="cineva-input rounded-xl px-3 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-2 text-[10px] font-mono text-[var(--text-muted)]">
              <label>
                STD ($)
                <input
                  type="number"
                  min={1}
                  required
                  value={stdPrice}
                  onChange={(e) => setStdPrice(Number(e.target.value))}
                  className="cineva-input mt-1 w-full rounded-lg px-2 py-1.5 text-xs"
                />
              </label>
              <label>
                PREM ($)
                <input
                  type="number"
                  min={1}
                  required
                  value={premPrice}
                  onChange={(e) => setPremPrice(Number(e.target.value))}
                  className="cineva-input mt-1 w-full rounded-lg px-2 py-1.5 text-xs"
                />
              </label>
              <label>
                VIP ($)
                <input
                  type="number"
                  min={1}
                  required
                  value={vipPrice}
                  onChange={(e) => setVipPrice(Number(e.target.value))}
                  className="cineva-input mt-1 w-full rounded-lg px-2 py-1.5 text-xs"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={schedulingShow || data.screens.length === 0}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] py-3 text-xs font-semibold text-[var(--accent-ink)] hover:brightness-110 transition disabled:opacity-50"
            >
              {schedulingShow && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {schedulingShow ? "Publishing..." : "Publish Showtime"}
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: Movies & Marketing */}
      {tab === "movies" && (
        <div className="space-y-8">
          <CreateMovieMarketingForm
            screens={data.screens.map((sc) => ({
              id: sc.id,
              name: sc.name,
              format: sc.format,
              seatCount: sc.seatCount,
              cinemaName: sc.cinema.name,
            }))}
            endpoint="/api/theater/movies"
            accent="sky"
            onCreated={async (msg) => {
              notifyOk(msg);
              await loadData();
            }}
          />

          <TmdbImporterPanel
            onImported={() => {
              notifyOk("Live theatrical release imported.");
              void loadData();
            }}
          />

          <div className="space-y-4">
            <h3 className="font-serif text-2xl text-[var(--text)]">
              Catalog Marketing Status ({data.movies.length})
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.movies.map((m) => {
                const hasTrailer = parseTrailerUrl(m.trailerUrl).kind !== "none";
                const imdbHref = resolveMovieImdbUrl(m);
                return (
                  <div
                    key={m.id}
                    className="cineva-panel flex gap-3.5 rounded-2xl p-3.5"
                  >
                    <img
                      src={m.posterUrl}
                      alt={m.title}
                      className="h-24 w-16 shrink-0 rounded-xl object-cover bg-[var(--surface-1)]"
                    />
                    <div className="flex flex-1 flex-col justify-between min-w-0">
                      <div>
                        <h4 className="font-serif text-base font-semibold text-[var(--text)] truncate">
                          {m.title}
                        </h4>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {m.director} · {m.rating} · {m.durationMinutes}m
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${
                              hasTrailer
                                ? "bg-[#6dbe8a]/15 text-[#6dbe8a]"
                                : "bg-[var(--surface-2)] text-[var(--text-muted)]"
                            }`}
                          >
                            <Play className="h-2.5 w-2.5" />
                            {hasTrailer ? "Trailer Live" : "No Trailer"}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${
                              imdbHref
                                ? "bg-[var(--surface-2)] text-[var(--accent)]"
                                : "bg-[var(--surface-2)] text-[var(--text-muted)]"
                            }`}
                          >
                            <Star className="h-2.5 w-2.5" />
                            {imdbHref ? `IMDb ${m.imdbScore.toFixed(1)}` : "No IMDb"}
                          </span>
                        </div>
                      </div>

                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openMarketingEdit(m)}
                          className="inline-flex items-center gap-1 rounded-full border border-[var(--hairline)] bg-[var(--surface-2)] px-2.5 py-1 text-[10px] font-medium text-[var(--text)] hover:bg-[#e8b86d]/14 transition"
                        >
                          <Link2 className="h-2.5 w-2.5" />
                          Edit Links
                        </button>
                        <Link
                          href={`/movies/${m.slug}`}
                          className="inline-flex items-center gap-1 text-[10px] text-[var(--accent)] hover:underline"
                        >
                          View Page <ExternalLink className="h-2.5 w-2.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Theaters, Screens & New Owners */}
      {tab === "venues" && (
        <TheaterSetupPanel
          role={data.role}
          cinemas={data.cinemas}
          screens={data.screens}
          owners={data.owners}
          onUpdated={async (msg, newScreenId) => {
            notifyOk(msg);
            if (newScreenId) setScreenId(newScreenId);
            await loadData();
          }}
        />
      )}

      {/* Edit Marketing Links Modal */}
      {editingMovie && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingMovie(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--scrim)] p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleSaveMarketing}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-[var(--hairline)] bg-[var(--surface-1)] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--accent)]">
                  Update Marketing Links
                </p>
                <h3 className="font-serif text-2xl font-semibold text-[var(--text)]">
                  {editingMovie.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingMovie(null)}
                className="rounded-full bg-[var(--surface-2)] p-1.5 text-[var(--text-muted)] hover:bg-[#e8b86d]/14"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <label className="block space-y-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
              Official Trailer URL
              <input
                type="url"
                placeholder="https://www.youtube.com/watch?v=..."
                value={editTrailer}
                onChange={(e) => setEditTrailer(e.target.value)}
                className="cineva-input mt-1 w-full rounded-xl px-3.5 py-2.5 text-xs"
              />
            </label>

            <label className="block space-y-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
              IMDb URL or ID
              <input
                type="text"
                placeholder="https://www.imdb.com/title/tt... or tt1234567"
                value={editImdb}
                onChange={(e) => setEditImdb(e.target.value)}
                className="cineva-input mt-1 w-full rounded-xl px-3.5 py-2.5 text-xs"
              />
            </label>

            <label className="block space-y-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
              IMDb Rating (0–10)
              <input
                type="number"
                step="0.1"
                min={0}
                max={10}
                value={editScore}
                onChange={(e) => setEditScore(Number(e.target.value))}
                className="cineva-input mt-1 w-full rounded-xl px-3.5 py-2.5 text-xs"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingMovie(null)}
                className="rounded-full border border-[var(--hairline)] px-4 py-2 text-xs text-[var(--text-muted)] hover:bg-[var(--surface-2)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingMarketing}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:brightness-110 disabled:opacity-50"
              >
                {savingMarketing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Marketing Kit
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
