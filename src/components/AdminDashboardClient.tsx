"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  Building2,
  CalendarPlus,
  DollarSign,
  ExternalLink,
  Film,
  Loader2,
  Play,
  Save,
  Star,
  Ticket,
  Users,
} from "lucide-react";
import { formatCents, formatShowDate, formatShowTime } from "@/lib/format";
import { parseTrailerUrl, resolveMovieImdbUrl } from "@/lib/media-links";
import { CreateMovieMarketingForm } from "./CreateMovieMarketingForm";
import { TheaterSetupPanel } from "./TheaterSetupPanel";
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
  cinemas: Array<{ id: string; name: string; city: string; address: string }>;
  movies: Array<{
    id: string;
    slug: string;
    title: string;
    director: string;
    rating: string;
    durationMinutes: number;
    accentColor: string;
    posterUrl: string;
    trailerUrl: string;
    imdbUrl?: string | null;
    imdbScore: number;
    featured: boolean;
  }>;
  screens: Array<{
    id: string;
    cinemaId: string;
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
  const [tab, setTab] = useState<"analytics" | "movies" | "shows" | "venues">(
    "analytics"
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [schedulingShow, setSchedulingShow] = useState(false);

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

  const handleCreateShow = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    const parsedDate = new Date(sDateTime);
    if (!sDateTime || Number.isNaN(parsedDate.getTime())) {
      setStatusMessage("Please select a valid date and time.");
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
            STANDARD: Math.max(100, Math.round((Number(sStandard) || 1) * 100)),
            PREMIUM: Math.max(100, Math.round((Number(sPremium) || 1) * 100)),
            VIP: Math.max(100, Math.round((Number(sVip) || 1) * 100)),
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
      <div className="flex items-center justify-center py-32 text-[var(--text-muted)] gap-2 text-sm">
        <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
        Loading studio console...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="cineva-panel rounded-2xl p-8 text-center text-[var(--text-muted)]">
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
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--hairline)] pb-4">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["analytics", "Sales Analytics", BarChart3],
              ["movies", "Movies & Marketing", Film],
              ["shows", "Shows & Pricing", CalendarPlus],
              ["venues", "Theaters & Owners", Building2],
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

        {statusMessage && (
          <span className="rounded-full border border-[#6dbe8a]/35 bg-[#6dbe8a]/15 px-4 py-1.5 text-xs text-[#6dbe8a]">
            {statusMessage}
          </span>
        )}
      </div>

      {tab === "analytics" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="cineva-panel rounded-2xl p-5">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--text-muted)]">
                <span>Total Revenue</span>
                <DollarSign className="h-4 w-4 text-[var(--accent)]" />
              </div>
              <div className="mt-2 font-mono text-3xl font-semibold text-[var(--text)]">
                {formatCents(data.analytics.totalRevenueCents)}
              </div>
            </div>

            <div className="cineva-panel rounded-2xl p-5">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--text-muted)]">
                <span>Confirmed Orders</span>
                <Ticket className="h-4 w-4 text-[#6dbe8a]" />
              </div>
              <div className="mt-2 font-mono text-3xl font-semibold text-[var(--text)]">
                {data.analytics.confirmedBookingsCount}
              </div>
            </div>

            <div className="cineva-panel rounded-2xl p-5">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--text-muted)]">
                <span>Tickets Issued</span>
                <Users className="h-4 w-4 text-[var(--accent)]" />
              </div>
              <div className="mt-2 font-mono text-3xl font-semibold text-[var(--text)]">
                {data.analytics.confirmedSeatsCount}
              </div>
            </div>

            <div className="cineva-panel rounded-2xl p-5">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--text-muted)]">
                <span>Active Holds</span>
                <BarChart3 className="h-4 w-4 text-[var(--accent)]" />
              </div>
              <div className="mt-2 font-mono text-3xl font-semibold text-[var(--text)]">
                {data.analytics.activeHoldsCount}
              </div>
            </div>
          </div>

          <div className="cineva-panel rounded-3xl p-6 space-y-4">
            <h2 className="font-serif text-2xl text-[var(--text)]">
              Box Office Revenue by Film
            </h2>
            {data.analytics.revenueByMovie.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">
                No confirmed ticket sales recorded yet.
              </p>
            ) : (
              <div className="space-y-3">
                {data.analytics.revenueByMovie.map((row) => (
                  <div key={row.movieId} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--text)]">{row.title}</span>
                      <span className="font-mono text-[var(--text-muted)]">
                        {formatCents(row.revenueCents)} ({row.tickets} tickets)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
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
          <CreateMovieMarketingForm
            screens={data.screens.map((sc) => ({
              id: sc.id,
              name: sc.name,
              format: sc.format,
              seatCount: sc._count.seats,
              cinemaName: sc.cinema.name,
            }))}
            endpoint="/api/theater/movies"
            accent="amber"
            onCreated={async (msg) => {
              setStatusMessage(msg);
              await loadOverview();
            }}
          />

          <TmdbImporterPanel onImported={() => void loadOverview()} />

          <div className="space-y-4">
            <h2 className="font-serif text-2xl text-[var(--text)]">
              Active Film Catalog ({data.movies.length})
            </h2>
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
                      className="h-20 w-14 shrink-0 rounded-lg object-cover bg-[var(--surface-1)]"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-serif text-base font-semibold text-[var(--text)] truncate">
                          {m.title}
                        </h3>
                        {m.featured && (
                          <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 font-mono text-[9px] text-[var(--accent)] shrink-0">
                            Hero
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">
                        {m.director} · {m.rating} · {m.durationMinutes}m
                      </p>
                      <div className="mt-1.5 flex items-center gap-2 text-[10px] font-mono">
                        <span className={hasTrailer ? "text-[#6dbe8a] inline-flex items-center gap-1" : "text-[var(--text-muted)]"}>
                          <Play className="h-2.5 w-2.5" />
                          {hasTrailer ? "Trailer" : "No trailer"}
                        </span>
                        {imdbHref ? (
                          <a
                            href={imdbHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline"
                          >
                            <Star className="h-2.5 w-2.5" />
                            IMDb {m.imdbScore.toFixed(1)}
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        ) : (
                          <span className="text-[var(--text-muted)]">IMDb {m.imdbScore.toFixed(1)}</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === "shows" && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_360px]">
          <div className="space-y-3">
            <h2 className="font-serif text-2xl text-[var(--text)]">
              Showtimes &amp; Tier Pricing (USD)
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
                    className="cineva-panel rounded-2xl p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="font-serif text-lg text-[var(--text)]">
                        {sh.movie.title}
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        {sh.screen.cinema.name} · {sh.screen.name} ·{" "}
                        {formatShowDate(sh.startTime)} {formatShowTime(sh.startTime)} ·{" "}
                        {sh.format} ({sh._count.bookingSeats} sold)
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {(["STANDARD", "PREMIUM", "VIP"] as const).map((tier) => (
                        <label key={tier} className="flex items-center gap-1 font-mono">
                          <span className="text-[10px] text-[var(--text-muted)]">{tier[0]}:$</span>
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
                            className="cineva-input w-14 rounded-lg px-2 py-1 text-xs"
                          />
                        </label>
                      ))}
                      <button
                        type="button"
                        onClick={() => handleUpdateShowPrice(sh.id)}
                        className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-2)] px-3 py-1.5 text-xs text-[var(--text)] hover:bg-[#e8b86d]/14 transition"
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
            className="cineva-panel h-fit rounded-3xl p-6 space-y-3.5"
          >
            <h3 className="flex items-center gap-2 font-serif text-xl text-[var(--text)]">
              <CalendarPlus className="h-4 w-4 text-[var(--accent)]" />
              Schedule Showtime
            </h3>
            <select
              value={sMovieId}
              onChange={(e) => setSMovieId(e.target.value)}
              className="cineva-input w-full rounded-xl px-3 py-2.5 text-xs"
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
              className="cineva-input w-full rounded-xl px-3 py-2.5 text-xs"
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
              className="cineva-input w-full rounded-xl px-3 py-2.5 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={sFormat}
                onChange={(e) => setSFormat(e.target.value)}
                placeholder="Format"
                className="cineva-input rounded-xl px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={sLanguage}
                onChange={(e) => setSLanguage(e.target.value)}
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
                  value={sStandard}
                  onChange={(e) => setSStandard(Number(e.target.value))}
                  className="cineva-input mt-1 w-full rounded-lg px-2 py-1.5 text-xs"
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
                  className="cineva-input mt-1 w-full rounded-lg px-2 py-1.5 text-xs"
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
                  className="cineva-input mt-1 w-full rounded-lg px-2 py-1.5 text-xs"
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={schedulingShow}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] py-3 text-xs font-semibold text-[var(--accent-ink)] hover:brightness-110 transition disabled:opacity-50"
            >
              {schedulingShow && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {schedulingShow ? "Publishing..." : "Publish Showtime"}
            </button>
          </form>
        </div>
      )}

      {tab === "venues" && (
        <TheaterSetupPanel
          role="ADMIN"
          cinemas={data.cinemas}
          screens={data.screens.map((sc) => ({
            id: sc.id,
            cinemaId: sc.cinemaId,
            name: sc.name,
            format: sc.format,
            seatCount: sc._count.seats,
            cinema: { name: sc.cinema.name },
          }))}
          onUpdated={async (msg) => {
            setStatusMessage(msg);
            await loadOverview();
          }}
        />
      )}
    </div>
  );
}
