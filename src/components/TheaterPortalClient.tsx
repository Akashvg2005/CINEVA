"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  CalendarPlus,
  DollarSign,
  ExternalLink,
  Loader2,
  Monitor,
  Plus,
  Save,
  Ticket,
  Trash2,
} from "lucide-react";
import { formatCents } from "@/lib/format";
import { TmdbImporterPanel } from "./TmdbImporterPanel";

interface TheaterOverview {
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
    title: string;
    durationMinutes: number;
    rating: string;
    accentColor: string;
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
    accentColor: string;
    screenName: string;
    cinemaName: string;
    soldSeats: number;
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
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  // Add new auditorium screen state
  const [newScreenCinemaId, setNewScreenCinemaId] = useState("");
  const [newScreenName, setNewScreenName] = useState("");
  const [newScreenFormat, setNewScreenFormat] = useState("Dolby Atmos");
  const [newScreenRows, setNewScreenRows] = useState(7);
  const [newScreenCols, setNewScreenCols] = useState(10);

  const [schedulingShow, setSchedulingShow] = useState(false);
  const [scheduleFeedback, setScheduleFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [savingShowId, setSavingShowId] = useState<string | null>(null);
  const [deletingShowId, setDeletingShowId] = useState<string | null>(null);
  const [addingScreen, setAddingScreen] = useState(false);

  // Inline edits per showtime
  const [drafts, setDrafts] = useState<Record<string, ShowDraft>>({});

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
      setNewScreenCinemaId((p) =>
        p && json.cinemas.some((c) => c.id === p) ? p : (json.cinemas[0]?.id ?? "")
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

  const handleScheduleShow = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    setScheduleFeedback(null);

    if (!movieId) {
      const msg = "Please select a movie to schedule.";
      setErrorMsg(msg);
      setScheduleFeedback({ ok: false, text: msg });
      return;
    }
    if (!screenId) {
      const msg = "Please add an auditorium screen before scheduling.";
      setErrorMsg(msg);
      setScheduleFeedback({ ok: false, text: msg });
      return;
    }

    const parsedDate = new Date(startLocal);
    if (!startLocal || Number.isNaN(parsedDate.getTime())) {
      const msg = "Please enter a valid date and time.";
      setErrorMsg(msg);
      setScheduleFeedback({ ok: false, text: msg });
      return;
    }

    const stdCents = Math.round((Number(stdPrice) || 0) * 100);
    const premCents = Math.round((Number(premPrice) || 0) * 100);
    const vipCents = Math.round((Number(vipPrice) || 0) * 100);
    if (stdCents < 100 || premCents < 100 || vipCents < 100) {
      const msg = "Ticket prices must be at least $1.00 for every tier.";
      setErrorMsg(msg);
      setScheduleFeedback({ ok: false, text: msg });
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
            STANDARD: stdCents,
            PREMIUM: premCents,
            VIP: vipCents,
          },
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = d.error || "Could not schedule screening.";
        setErrorMsg(msg);
        setScheduleFeedback({ ok: false, text: msg });
        return;
      }
      setStatusMsg("New screening published.");
      setScheduleFeedback({ ok: true, text: "New screening published." });
      await loadData();
    } catch {
      const msg = "Network error while scheduling screening.";
      setErrorMsg(msg);
      setScheduleFeedback({ ok: false, text: msg });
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
      setStatusMsg("Screening timing & pricing updated.");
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
      setStatusMsg("Screening cancelled.");
      await loadData();
    } catch {
      setErrorMsg("Network error while removing screening.");
    } finally {
      setDeletingShowId(null);
    }
  };

  const handleCreateScreen = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    setAddingScreen(true);
    try {
      const res = await fetch("/api/theater/screens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cinemaId: newScreenCinemaId,
          name: newScreenName.trim(),
          format: newScreenFormat.trim(),
          rowsCount: Number(newScreenRows),
          colsCount: Number(newScreenCols),
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(d.error || "Failed to add screen.");
        return;
      }
      setNewScreenName("");
      if (d.screen?.id) {
        setScreenId(d.screen.id);
      }
      setStatusMsg(`Added auditorium (${d.seatCount} seats ready).`);
      await loadData();
    } catch {
      setErrorMsg("Network error while creating screen.");
    } finally {
      setAddingScreen(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-28 text-zinc-400 gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-sky-400" />
        Loading theater schedules...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-2xl border border-white/10 p-8 text-center text-zinc-400">
        Unable to load theater portal data.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Managed Cinemas & Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
            <span>MANAGED THEATERS</span>
            <Building2 className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-white">
            {data.cinemas.length}
          </div>
          <p className="mt-1 text-xs text-zinc-400 truncate">
            {data.cinemas.map((c) => c.name).join(", ")}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
            <span>AUDITORIUM SCREENS</span>
            <Monitor className="h-4 w-4 text-amber-300" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-white">
            {data.stats.totalScreens}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
            <span>SCHEDULED SHOWS</span>
            <Ticket className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-white">
            {data.stats.totalShows}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
            <span>THEATER REVENUE</span>
            <DollarSign className="h-4 w-4 text-amber-300" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-white">
            {formatCents(data.stats.totalRevenueCents)}
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            {data.stats.totalTicketsSold} tickets sold
          </p>
        </div>
      </div>

      {(statusMsg || errorMsg) && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs ${
            errorMsg
              ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
              : "border-emerald-400/30 bg-emerald-400/10 text-emerald-200"
          }`}
        >
          {errorMsg || statusMsg}
        </div>
      )}

      <TmdbImporterPanel onImported={() => void loadData()} />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_380px]">
        {/* Left: Manage Screenings & Timings */}
        <div className="space-y-4">
          <h2 className="font-serif text-2xl text-white">
            Screenings & Timings ({data.shows.length})
          </h2>

          {data.shows.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-zinc-400">
              No screenings scheduled yet for your theater. Use the scheduler on
              the right to publish your first showtime.
            </div>
          ) : (
            <div className="space-y-3">
              {data.shows.map((sh) => {
                const draft = drafts[sh.id];
                if (!draft) return null;
                return (
                  <div
                    key={sh.id}
                    className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: sh.accentColor }}
                          />
                          <h3 className="font-serif text-lg font-semibold text-white">
                            {sh.movieTitle}
                          </h3>
                        </div>
                        <p className="text-xs text-zinc-400">
                          {sh.cinemaName} • {sh.screenName} •{" "}
                          <span className="font-mono text-zinc-300">
                            {sh.soldSeats} sold
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <Link
                          href={`/shows/${sh.id}`}
                          className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-zinc-200 hover:bg-white/15 transition"
                        >
                          <ExternalLink className="h-3 w-3" /> Seats
                        </Link>
                        <button
                          type="button"
                          disabled={savingShowId === sh.id}
                          onClick={() => handleSaveShow(sh.id)}
                          className="inline-flex items-center gap-1 rounded-full bg-sky-400/20 border border-sky-400/40 px-3 py-1 text-xs font-medium text-sky-200 hover:bg-sky-400/30 transition disabled:opacity-50"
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
                          className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs text-rose-300 hover:bg-rose-500/20 transition disabled:opacity-50"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-6 text-xs">
                      <label className="col-span-2 flex flex-col gap-1 font-mono text-[10px] text-zinc-400">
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
                          className="rounded-lg border border-white/15 bg-black/60 px-2 py-1.5 text-xs text-white"
                        />
                      </label>
                      <label className="flex flex-col gap-1 font-mono text-[10px] text-zinc-400">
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
                          className="rounded-lg border border-white/15 bg-black/60 px-2 py-1.5 text-xs text-white"
                        />
                      </label>
                      <label className="flex flex-col gap-1 font-mono text-[10px] text-zinc-400">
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
                          className="rounded-lg border border-white/15 bg-black/60 px-2 py-1.5 text-xs text-white"
                        />
                      </label>
                      <label className="flex flex-col gap-1 font-mono text-[10px] text-zinc-400">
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
                          className="rounded-lg border border-white/15 bg-black/60 px-2 py-1.5 text-xs text-white"
                        />
                      </label>
                      <label className="flex flex-col gap-1 font-mono text-[10px] text-zinc-400">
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
                          className="rounded-lg border border-white/15 bg-black/60 px-2 py-1.5 text-xs text-white"
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Schedule Screening + Add Screen Forms */}
        <div className="space-y-6">
          <form
            onSubmit={handleScheduleShow}
            className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 space-y-3.5"
          >
            <h3 className="flex items-center gap-2 font-serif text-xl text-white">
              <CalendarPlus className="h-4 w-4 text-sky-400" />
              Schedule Screening
            </h3>

            <select
              value={movieId}
              onChange={(e) => setMovieId(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/70 px-3 py-2 text-xs text-white"
            >
              {data.movies.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title} ({m.durationMinutes}m)
                </option>
              ))}
            </select>

            <select
              value={screenId}
              onChange={(e) => setScreenId(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/70 px-3 py-2 text-xs text-white"
            >
              {data.screens.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.cinema.name} — {sc.name} ({sc.seatCount} seats)
                </option>
              ))}
            </select>

            <input
              type="datetime-local"
              required
              value={startLocal}
              onChange={(e) => setStartLocal(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
            />

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                placeholder="Format (IMAX, 2D)"
                className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                required
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                placeholder="Language"
                className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="grid grid-cols-3 gap-2 text-[10px] font-mono text-zinc-400">
              <label>
                STD ($)
                <input
                  type="number"
                  min={1}
                  required
                  value={stdPrice}
                  onChange={(e) => setStdPrice(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-2 py-1.5 text-xs text-white"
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
                  className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-2 py-1.5 text-xs text-white"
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
                  className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-2 py-1.5 text-xs text-white"
                />
              </label>
            </div>

            {scheduleFeedback && (
              <div
                className={`rounded-xl border px-3 py-2 text-xs ${
                  scheduleFeedback.ok
                    ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-200"
                    : "border-rose-500/40 bg-rose-500/10 text-rose-200"
                }`}
              >
                {scheduleFeedback.text}
              </div>
            )}

            <button
              type="submit"
              disabled={schedulingShow}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-sky-400 py-2.5 text-xs font-semibold text-black hover:bg-sky-300 transition disabled:opacity-50"
            >
              {schedulingShow && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {schedulingShow ? "Publishing..." : "Publish Showtime"}
            </button>
          </form>

          <form
            onSubmit={handleCreateScreen}
            className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 space-y-3.5"
          >
            <h3 className="flex items-center gap-2 font-serif text-xl text-white">
              <Plus className="h-4 w-4 text-amber-300" />
              Add Auditorium Screen
            </h3>
            <select
              value={newScreenCinemaId}
              onChange={(e) => setNewScreenCinemaId(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/70 px-3 py-2 text-xs text-white"
            >
              {data.cinemas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.city})
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              placeholder="Screen Name (e.g. Hall 4 Laser)"
              value={newScreenName}
              onChange={(e) => setNewScreenName(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              placeholder="Format (IMAX, Dolby Atmos, 2D)"
              value={newScreenFormat}
              onChange={(e) => setNewScreenFormat(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2 text-[10px] font-mono text-zinc-400">
              <label>
                ROWS (4-10)
                <input
                  type="number"
                  min={4}
                  max={10}
                  value={newScreenRows}
                  onChange={(e) => setNewScreenRows(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-2 py-1.5 text-xs text-white"
                />
              </label>
              <label>
                SEATS/ROW (6-14)
                <input
                  type="number"
                  min={6}
                  max={14}
                  value={newScreenCols}
                  onChange={(e) => setNewScreenCols(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-2 py-1.5 text-xs text-white"
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={addingScreen}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-white/20 bg-white/10 py-2.5 text-xs font-semibold text-white hover:bg-white/20 transition disabled:opacity-50"
            >
              {addingScreen && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {addingScreen ? "Creating Screen..." : "Add Auditorium Screen"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
