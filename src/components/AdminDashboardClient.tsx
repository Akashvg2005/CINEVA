"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  CalendarPlus,
  DollarSign,
  Film,
  Loader2,
  Plus,
  Save,
  Ticket,
  Users,
} from "lucide-react";
import { formatCents, formatShowDate, formatShowTime } from "@/lib/format";
import { TmdbImporterPanel } from "./TmdbImporterPanel";

interface OverviewData {
  analytics: {
    totalRevenueCents: number;
    confirmedBookingsCount: number;
    confirmedSeatsCount: number;
    activeHoldsCount: number;
    revenueByMovie: Array<{
      movieId: string;
      title: string;
      accentColor: string;
      revenueCents: number;
      tickets: number;
    }>;
  };
  movies: Array<{
    id: string;
    slug: string;
    title: string;
    director: string;
    rating: string;
    durationMinutes: number;
    accentColor: string;
    featured: boolean;
  }>;
  screens: Array<{
    id: string;
    name: string;
    format: string;
    cinema: { name: string; city: string };
    _count: { seats: number };
  }>;
  shows: Array<{
    id: string;
    startTime: string;
    format: string;
    language: string;
    priceTiers: { STANDARD: number; PREMIUM: number; VIP: number };
    movie: { id: string; title: string; accentColor: string };
    screen: { name: string; cinema: { name: string } };
    _count: { bookingSeats: number };
  }>;
}

function toLocalDatetimeInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function AdminDashboardClient() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"analytics" | "movies" | "shows">("analytics");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [schedulingShow, setSchedulingShow] = useState(false);

  // New Movie Form
  const [mTitle, setMTitle] = useState("");
  const [mTagline, setMTagline] = useState("");
  const [mSynopsis, setMSynopsis] = useState("");
  const [mDirector, setMDirector] = useState("");
  const [mGenres, setMGenres] = useState("Drama, Sci-Fi");
  const [mMoods, setMMoods] = useState("atmospheric, visual");
  const [mDuration, setMDuration] = useState(128);
  const [mRating, setMRating] = useState("PG-13");
  const [mAccent, setMAccent] = useState("#E59A3C");

  // New Show Form
  const [sMovieId, setSMovieId] = useState("");
  const [sScreenId, setSScreenId] = useState("");
  const [sDateTime, setSDateTime] = useState(() => {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    d.setHours(19, 30, 0, 0);
    return toLocalDatetimeInput(d);
  });
  const [sFormat, setSFormat] = useState("IMAX");
  const [sLanguage, setSLanguage] = useState("English");
  const [sStandard, setSStandard] = useState(18);
  const [sPremium, setSPremium] = useState(24);
  const [sVip, setSVip] = useState(34);

  // Inline show price edits
  const [priceDrafts, setPriceDrafts] = useState<
    Record<string, { STANDARD: number; PREMIUM: number; VIP: number }>
  >({});

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (!res.ok) return;
      const json: OverviewData = await res.json();
      setData(json);
      setSMovieId((prev) =>
        prev && json.movies.some((m) => m.id === prev)
          ? prev
          : (json.movies[0]?.id ?? "")
      );
      setSScreenId((prev) =>
        prev && json.screens.some((s) => s.id === prev)
          ? prev
          : (json.screens[0]?.id ?? "")
      );
      const drafts: Record<
        string,
        { STANDARD: number; PREMIUM: number; VIP: number }
      > = {};
      for (const sh of json.shows) {
        drafts[sh.id] = {
          STANDARD: Math.round((sh.priceTiers?.STANDARD ?? 1500) / 100),
          PREMIUM: Math.round((sh.priceTiers?.PREMIUM ?? 2100) / 100),
          VIP: Math.round((sh.priceTiers?.VIP ?? 2900) / 100),
        };
      }
      setPriceDrafts(drafts);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadOverview();
    }, 0);
    return () => clearTimeout(id);
  }, [loadOverview]);

  const handleCreateMovie = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    const res = await fetch("/api/admin/movies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: mTitle,
        tagline: mTagline,
        synopsis: mSynopsis,
        director: mDirector,
        cast: ["Ensemble Cast"],
        genres: mGenres
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        moodTags: mMoods
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean),
        durationMinutes: Number(mDuration),
        rating: mRating,
        accentColor: mAccent,
        secondaryColor: "#141424",
        featured: true,
      }),
    });
    if (res.ok) {
      setMTitle("");
      setMTagline("");
      setMSynopsis("");
      setMDirector("");
      setStatusMessage("Movie published to catalog.");
      await loadOverview();
    } else {
      const err = await res.json().catch(() => ({}));
      setStatusMessage(err.error || "Failed to create movie.");
    }
  };

  const handleCreateShow = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    const parsedDate = new Date(sDateTime);
    if (!sDateTime || Number.isNaN(parsedDate.getTime())) {
      setStatusMessage("Please select a valid date and time.");
      return;
    }
    const stdCents = Math.round((Number(sStandard) || 0) * 100);
    const premCents = Math.round((Number(sPremium) || 0) * 100);
    const vipCents = Math.round((Number(sVip) || 0) * 100);
    if (stdCents < 100 || premCents < 100 || vipCents < 100) {
      setStatusMessage("Ticket prices must be at least $1.00.");
      return;
    }

    setSchedulingShow(true);
    try {
      const res = await fetch("/api/admin/shows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movieId: sMovieId,
          screenId: sScreenId,
          startTime: parsedDate.toISOString(),
          format: sFormat.trim() || "IMAX",
          language: sLanguage.trim() || "English",
          priceTiers: {
            STANDARD: stdCents,
            PREMIUM: premCents,
            VIP: vipCents,
          },
        }),
      });
      if (res.ok) {
        setStatusMessage("Showtime scheduled.");
        await loadOverview();
      } else {
        const err = await res.json().catch(() => ({}));
        setStatusMessage(err.error || "Failed to schedule showtime.");
      }
    } catch {
      setStatusMessage("Network error while scheduling showtime.");
    } finally {
      setSchedulingShow(false);
    }
  };

  const handleUpdateShowPrice = async (showId: string) => {
    const draft = priceDrafts[showId];
    if (!draft) return;
    setStatusMessage(null);
    const res = await fetch("/api/admin/shows", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        showId,
        priceTiers: {
          STANDARD: Math.round(draft.STANDARD * 100),
          PREMIUM: Math.round(draft.PREMIUM * 100),
          VIP: Math.round(draft.VIP * 100),
        },
      }),
    });
    if (res.ok) {
      setStatusMessage("Showtime pricing updated.");
      await loadOverview();
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32 text-zinc-400 gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-amber-400" />
        Loading studio dashboard...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-2xl border border-white/10 p-8 text-center text-zinc-400">
        Unable to load admin data.
      </div>
    );
  }

  const maxRev = Math.max(
    1,
    ...data.analytics.revenueByMovie.map((r) => r.revenueCents)
  );

  return (
    <div className="space-y-8">
      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex gap-2">
          {(
            [
              ["analytics", "Sales Analytics", BarChart3],
              ["movies", "Movies Catalog", Film],
              ["shows", "Shows & Pricing", CalendarPlus],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition ${
                tab === id
                  ? "bg-amber-400 text-black font-semibold"
                  : "border border-white/15 bg-white/5 text-zinc-300 hover:bg-white/10"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {statusMessage && (
          <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-1.5 text-xs text-emerald-300">
            {statusMessage}
          </span>
        )}
      </div>

      {tab === "analytics" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
                <span>TOTAL REVENUE</span>
                <DollarSign className="h-4 w-4 text-amber-300" />
              </div>
              <div className="mt-2 font-mono text-3xl font-bold text-white">
                {formatCents(data.analytics.totalRevenueCents)}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
                <span>CONFIRMED BOOKINGS</span>
                <Ticket className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="mt-2 font-mono text-3xl font-bold text-white">
                {data.analytics.confirmedBookingsCount}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
                <span>TICKETS ISSUED</span>
                <Users className="h-4 w-4 text-sky-400" />
              </div>
              <div className="mt-2 font-mono text-3xl font-bold text-white">
                {data.analytics.confirmedSeatsCount}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
                <span>ACTIVE SEAT HOLDS</span>
                <BarChart3 className="h-4 w-4 text-purple-400" />
              </div>
              <div className="mt-2 font-mono text-3xl font-bold text-white">
                {data.analytics.activeHoldsCount}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 space-y-4">
            <h2 className="font-serif text-2xl text-white">
              Box Office Revenue by Film
            </h2>
            {data.analytics.revenueByMovie.length === 0 ? (
              <p className="text-sm text-zinc-400">
                No confirmed ticket sales recorded yet.
              </p>
            ) : (
              <div className="space-y-3">
                {data.analytics.revenueByMovie.map((row) => (
                  <div key={row.movieId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-white">{row.title}</span>
                      <span className="font-mono text-zinc-300">
                        {formatCents(row.revenueCents)} ({row.tickets} tickets)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(4, (row.revenueCents / maxRev) * 100)}%`,
                          backgroundColor: row.accentColor,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "movies" && (
        <div className="space-y-8">
          <TmdbImporterPanel onImported={() => void loadOverview()} />
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_380px]">
          <div className="space-y-3">
            <h2 className="font-serif text-2xl text-white">
              Active Film Catalog ({data.movies.length})
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {data.movies.map((m) => (
                <div
                  key={m.id}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 flex items-center justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: m.accentColor }}
                      />
                      <h3 className="font-serif text-lg text-white">{m.title}</h3>
                    </div>
                    <p className="text-xs text-zinc-400">
                      {m.director} • {m.rating} • {m.durationMinutes}m
                    </p>
                  </div>
                  {m.featured && (
                    <span className="rounded-full bg-amber-400/15 px-2.5 py-0.5 font-mono text-[10px] text-amber-300">
                      Featured
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleCreateMovie}
            className="h-fit rounded-2xl border border-white/10 bg-white/[0.03] p-6 space-y-3.5"
          >
            <h3 className="flex items-center gap-2 font-serif text-xl text-white">
              <Plus className="h-4 w-4 text-amber-300" />
              Add New Film
            </h3>
            <input
              type="text"
              required
              placeholder="Title"
              value={mTitle}
              onChange={(e) => setMTitle(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              placeholder="Tagline"
              value={mTagline}
              onChange={(e) => setMTagline(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
            />
            <textarea
              required
              rows={3}
              placeholder="Synopsis"
              value={mSynopsis}
              onChange={(e) => setMSynopsis(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              placeholder="Director"
              value={mDirector}
              onChange={(e) => setMDirector(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Genres (comma)"
                value={mGenres}
                onChange={(e) => setMGenres(e.target.value)}
                className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                placeholder="Moods (comma)"
                value={mMoods}
                onChange={(e) => setMMoods(e.target.value)}
                className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                value={mDuration}
                onChange={(e) => setMDuration(Number(e.target.value))}
                className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={mRating}
                onChange={(e) => setMRating(e.target.value)}
                className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
              />
              <input
                type="color"
                value={mAccent}
                onChange={(e) => setMAccent(e.target.value)}
                className="h-9 w-full rounded-xl border border-white/15 bg-black/50 p-1"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-full bg-amber-400 py-2.5 text-xs font-semibold text-black hover:bg-amber-300 transition"
            >
              Create Movie
            </button>
          </form>
        </div>
        </div>
      )}

      {tab === "shows" && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_360px]">
          <div className="space-y-3">
            <h2 className="font-serif text-2xl text-white">
              Showtimes & Tier Pricing (USD)
            </h2>
            <div className="space-y-2.5">
              {data.shows.map((sh) => {
                const draft = priceDrafts[sh.id] ?? {
                  STANDARD: 15,
                  PREMIUM: 21,
                  VIP: 29,
                };
                return (
                  <div
                    key={sh.id}
                    className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="font-serif text-lg text-white">
                        {sh.movie.title}
                      </div>
                      <div className="text-xs text-zinc-400">
                        {sh.screen.cinema.name} • {sh.screen.name} •{" "}
                        {formatShowDate(sh.startTime)} {formatShowTime(sh.startTime)} •{" "}
                        {sh.format} ({sh._count.bookingSeats} sold)
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {(["STANDARD", "PREMIUM", "VIP"] as const).map((tier) => (
                        <label key={tier} className="flex items-center gap-1 font-mono">
                          <span className="text-[10px] text-zinc-400">{tier[0]}:$</span>
                          <input
                            type="number"
                            min={1}
                            value={draft[tier]}
                            onChange={(e) =>
                              setPriceDrafts((prev) => ({
                                ...prev,
                                [sh.id]: {
                                  ...draft,
                                  [tier]: Number(e.target.value),
                                },
                              }))
                            }
                            className="w-14 rounded-lg border border-white/15 bg-black/60 px-2 py-1 text-white"
                          />
                        </label>
                      ))}
                      <button
                        type="button"
                        onClick={() => handleUpdateShowPrice(sh.id)}
                        className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs text-white hover:bg-white/25 transition"
                      >
                        <Save className="h-3 w-3" /> Save
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={handleCreateShow}
            className="h-fit rounded-2xl border border-white/10 bg-white/[0.03] p-6 space-y-3.5"
          >
            <h3 className="flex items-center gap-2 font-serif text-xl text-white">
              <CalendarPlus className="h-4 w-4 text-amber-300" />
              Schedule Showtime
            </h3>
            <select
              value={sMovieId}
              onChange={(e) => setSMovieId(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/70 px-3 py-2 text-xs text-white"
            >
              {data.movies.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
            <select
              value={sScreenId}
              onChange={(e) => setSScreenId(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/70 px-3 py-2 text-xs text-white"
            >
              {data.screens.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.cinema.name} — {sc.name}
                </option>
              ))}
            </select>
            <input
              type="datetime-local"
              value={sDateTime}
              onChange={(e) => setSDateTime(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={sFormat}
                onChange={(e) => setSFormat(e.target.value)}
                placeholder="Format"
                className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={sLanguage}
                onChange={(e) => setSLanguage(e.target.value)}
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
                  value={sStandard}
                  onChange={(e) => setSStandard(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-2 py-1.5 text-xs text-white"
                />
              </label>
              <label>
                PREM ($)
                <input
                  type="number"
                  min={1}
                  required
                  value={sPremium}
                  onChange={(e) => setSPremium(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-2 py-1.5 text-xs text-white"
                />
              </label>
              <label>
                VIP ($)
                <input
                  type="number"
                  min={1}
                  required
                  value={sVip}
                  onChange={(e) => setSVip(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-2 py-1.5 text-xs text-white"
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={schedulingShow}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-amber-400 py-2.5 text-xs font-semibold text-black hover:bg-amber-300 transition disabled:opacity-50"
            >
              {schedulingShow && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {schedulingShow ? "Publishing..." : "Publish Showtime"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
