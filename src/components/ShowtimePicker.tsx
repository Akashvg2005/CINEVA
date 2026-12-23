"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Calendar, Globe, MapPin, Monitor, Sparkles } from "lucide-react";
import { formatCents, formatShowTime, getMinPriceCents } from "@/lib/format";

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

interface ShowtimePickerProps {
  shows: ShowDTO[];
  accentColor: string;
}

function toLocalDateKey(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function ShowtimePicker({ shows, accentColor }: ShowtimePickerProps) {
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
      <div className="cineva-panel rounded-3xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-zinc-500">
              Box Office
            </p>
            <h2 className="font-serif text-3xl font-semibold text-white">
              Select Date & Showtime
            </h2>
          </div>
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 font-mono text-[11px] text-zinc-300">
            {filteredShows.length} screening{filteredShows.length === 1 ? "" : "s"}
          </span>
        </div>

        {/* Date Filter */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-400">
            <Calendar className="h-3.5 w-3.5" style={{ color: accentColor }} />
            <span>Date</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {dates.length > 1 && (
              <button
                type="button"
                onClick={() => setSelectedDate("ALL")}
                className={`rounded-xl px-4 py-2 text-xs font-medium transition ${
                  activeDate === "ALL"
                    ? "text-black font-semibold shadow-lg"
                    : "border border-white/10 bg-black/35 text-zinc-300 hover:border-white/25"
                }`}
                style={
                  activeDate === "ALL"
                    ? { backgroundColor: accentColor }
                    : undefined
                }
              >
                All Dates
              </button>
            )}
            {dates.map((d) => {
              const active = d.key === activeDate;
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => setSelectedDate(d.key)}
                  className={`rounded-xl px-4 py-2 text-xs font-medium transition ${
                    active
                      ? "text-black font-semibold shadow-lg"
                      : "border border-white/10 bg-black/35 text-zinc-300 hover:border-white/25"
                  }`}
                  style={active ? { backgroundColor: accentColor } : undefined}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Format & Language */}
        {(formats.length > 2 || languages.length > 2) && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 pt-1">
            {formats.length > 2 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-400">
                  <Monitor className="h-3.5 w-3.5" style={{ color: accentColor }} />
                  <span>Format</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {formats.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setSelectedFormat(f)}
                      className={`rounded-full px-3.5 py-1.5 text-xs transition ${
                        f === selectedFormat
                          ? "bg-white text-black font-semibold"
                          : "border border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/10"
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
                <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-400">
                  <Globe className="h-3.5 w-3.5" style={{ color: accentColor }} />
                  <span>Language</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {languages.map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setSelectedLanguage(lang)}
                      className={`rounded-full px-3.5 py-1.5 text-xs transition ${
                        lang === selectedLanguage
                          ? "bg-white text-black font-semibold"
                          : "border border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/10"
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

      {/* Cinemas & Showtime Buttons */}
      {groupedByCinema.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/15 bg-white/[0.02] p-12 text-center space-y-2">
          <p className="font-serif text-2xl text-white">
            No showtimes scheduled yet
          </p>
          <p className="text-xs text-zinc-400">
            Theater partners can publish screenings for this film in the Theater Portal.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByCinema.map(({ cinema, shows: cinemaShows }) => (
            <motion.div
              key={cinema.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="cineva-panel rounded-3xl p-6"
            >
              <div className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <h3 className="font-serif text-2xl font-semibold text-white">
                    {cinema.name}
                  </h3>
                  <p className="flex items-center gap-1.5 text-xs text-zinc-400 mt-0.5">
                    <MapPin className="h-3.5 w-3.5" style={{ color: accentColor }} />
                    {cinema.city} — {cinema.address}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {cinemaShows.map((show) => (
                  <Link
                    key={show.id}
                    href={`/shows/${show.id}`}
                    className={`cineva-jelly group flex flex-col justify-between rounded-2xl border p-4 backdrop-blur-xl ${
                      "border-white/14 bg-white/[0.05] hover:border-white/35 hover:bg-white/[0.11] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]"
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-xl font-semibold text-white">
                        {formatShowTime(show.startTime)}
                      </span>
                      <span
                        className="rounded-md px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-black font-semibold"
                        style={{ backgroundColor: accentColor }}
                      >
                        {show.format}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between text-xs text-zinc-400">
                      <span className="truncate">{show.screen.name}</span>
                      <span className="font-mono text-[11px] text-zinc-300">
                        {show.language}
                      </span>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-white/[0.08] flex items-center justify-between text-xs">
                      <span className="text-zinc-400 font-mono text-[11px]">
                        From {formatCents(getMinPriceCents(show.priceTiers))}
                      </span>
                      <span
                        className="inline-flex items-center gap-1 font-medium group-hover:translate-x-0.5 transition-transform"
                        style={{ color: accentColor }}
                      >
                        <Sparkles className="h-3 w-3" />
                        Seats
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </section>
  );
}
