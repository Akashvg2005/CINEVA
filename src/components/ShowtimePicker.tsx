"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, Calendar, Globe, MapPin, Monitor } from "lucide-react";
import { formatCents, formatShowTime, getMinPriceCents } from "@/lib/format";
import { UI_SPRING } from "@/lib/motion";

export interface ShowDTO {
  id: string;
  startTime: string;
  format: string;
  language: string;
  priceTiers: Record<string, number>;
  screen: {
    id: string;
    name: string;
    format: string;
    cinema: {
      id: string;
      name: string;
      city: string;
      address: string;
    };
  };
}

function toLocalDateKey(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function ShowtimePicker({ shows }: { shows: ShowDTO[] }) {
  const dates = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of shows) {
      const key = toLocalDateKey(s.startTime);
      if (!map.has(key)) {
        const d = new Date(s.startTime);
        map.set(
          key,
          d.toLocaleDateString("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
          })
        );
      }
    }
    return Array.from(map.entries()).map(([key, label]) => ({ key, label }));
  }, [shows]);

  const formats = useMemo(
    () => ["All", ...Array.from(new Set(shows.map((s) => s.format)))],
    [shows]
  );

  const languages = useMemo(
    () => ["All", ...Array.from(new Set(shows.map((s) => s.language)))],
    [shows]
  );

  const [selectedDate, setSelectedDate] = useState<string>(
    dates[0]?.key ?? "ALL"
  );
  const [selectedFormat, setSelectedFormat] = useState<string>("All");
  const [selectedLanguage, setSelectedLanguage] = useState<string>("All");

  const activeDate =
    selectedDate === "ALL" || dates.some((d) => d.key === selectedDate)
      ? selectedDate
      : (dates[0]?.key ?? "ALL");

  const filteredShows = useMemo(() => {
    return shows.filter((s) => {
      if (
        activeDate &&
        activeDate !== "ALL" &&
        toLocalDateKey(s.startTime) !== activeDate
      ) {
        return false;
      }
      if (selectedFormat !== "All" && s.format !== selectedFormat) return false;
      if (selectedLanguage !== "All" && s.language !== selectedLanguage) return false;
      return true;
    });
  }, [shows, activeDate, selectedFormat, selectedLanguage]);

  const groupedByCinema = useMemo(() => {
    const groups = new Map<
      string,
      {
        cinema: ShowDTO["screen"]["cinema"];
        shows: ShowDTO[];
      }
    >();
    for (const show of filteredShows) {
      const cinema = show.screen.cinema;
      const existing = groups.get(cinema.id);
      if (existing) {
        existing.shows.push(show);
      } else {
        groups.set(cinema.id, { cinema, shows: [show] });
      }
    }
    return Array.from(groups.values());
  }, [filteredShows]);

  return (
    <section className="space-y-6">
      <div className="cineva-panel rounded-3xl p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--text-muted)]">
              Box Office
            </p>
            <h2 className="mt-1 font-serif text-3xl font-medium text-[var(--text)]">
              Select Date &amp; Showtime
            </h2>
          </div>
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
            {filteredShows.length} screening{filteredShows.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
            <Calendar className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
            <span>Date</span>
          </div>
          <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-[var(--hairline)] bg-[var(--surface-2)]/70 p-1">
            {dates.length > 1 && (
              <button
                type="button"
                onClick={() => setSelectedDate("ALL")}
                className={`relative rounded-xl px-4 py-2 text-xs font-medium transition-colors ${
                  activeDate === "ALL"
                    ? "text-[var(--accent-ink)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text)]"
                }`}
              >
                {activeDate === "ALL" && (
                  <motion.span
                    layoutId="showtime-date-pill"
                    transition={UI_SPRING}
                    className="absolute inset-0 rounded-xl"
                    style={{ backgroundColor: "var(--accent)" }}
                  />
                )}
                <span className="relative z-10 font-semibold">All Dates</span>
              </button>
            )}
            {dates.map((d) => {
              const active = d.key === activeDate;
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => setSelectedDate(d.key)}
                  className={`relative rounded-xl px-4 py-2 text-xs font-medium transition-colors ${
                    active
                      ? "text-[var(--accent-ink)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text)]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="showtime-date-pill"
                      transition={UI_SPRING}
                      className="absolute inset-0 rounded-xl"
                      style={{ backgroundColor: "var(--accent)" }}
                    />
                  )}
                  <span className="relative z-10 font-semibold">{d.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {(formats.length > 2 || languages.length > 2) && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 pt-1">
            {formats.length > 2 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                  <Monitor className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
                  <span>Format</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {formats.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setSelectedFormat(f)}
                      className={`rounded-full px-3.5 py-1.5 text-xs transition-colors ${
                        f === selectedFormat
                          ? "bg-[var(--text)] text-[var(--ink)] font-semibold"
                          : "border border-[var(--hairline)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {languages.length > 2 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                  <Globe className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
                  <span>Language</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {languages.map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setSelectedLanguage(lang)}
                      className={`rounded-full px-3.5 py-1.5 text-xs transition-colors ${
                        lang === selectedLanguage
                          ? "bg-[var(--text)] text-[var(--ink)] font-semibold"
                          : "border border-[var(--hairline)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]"
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {groupedByCinema.length === 0 ? (
        <div className="cineva-panel rounded-3xl p-12 text-center space-y-2">
          <p className="font-serif text-2xl text-[var(--text)]">
            No showtimes scheduled yet
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            Theater partners can publish screenings in the Theater Portal.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByCinema.map(({ cinema, shows: cinemaShows }) => (
            <div key={cinema.id} className="cineva-panel rounded-3xl p-6">
              <div className="mb-5">
                <h3 className="font-serif text-2xl font-medium text-[var(--text)]">
                  {cinema.name}
                </h3>
                <p className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] mt-0.5">
                  <MapPin className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
                  {cinema.city} — {cinema.address}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {cinemaShows.map((show) => (
                  <Link
                    key={show.id}
                    href={`/shows/${show.id}`}
                    className="group flex flex-col justify-between rounded-[14px] border border-[var(--hairline)] bg-[var(--surface-2)]/70 p-4 transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--accent)]"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-xl font-medium text-[var(--text)] tabular-nums">
                        {formatShowTime(show.startTime)}
                      </span>
                      <span
                        className="rounded-md px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.1em] font-semibold"
                        style={{
                          backgroundColor: "var(--accent)",
                          color: "var(--accent-ink)",
                        }}
                      >
                        {show.format}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span className="truncate">{show.screen.name}</span>
                      <span className="font-mono text-[11px] text-[var(--text)]">
                        {show.language}
                      </span>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-[var(--hairline)] flex items-center justify-between text-xs">
                      <span className="text-[var(--text-muted)] font-mono text-[11px] tabular-nums">
                        From {formatCents(getMinPriceCents(show.priceTiers))}
                      </span>
                      <span
                        className="inline-flex items-center gap-0.5 font-medium"
                        style={{ color: "var(--accent)" }}
                      >
                        Seats <ArrowUpRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
