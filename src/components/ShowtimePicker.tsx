"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Calendar, Globe, MapPin, Monitor, ArrowUpRight } from "lucide-react";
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
  accentColor?: string;
}

function toLocalDateKey(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function ShowtimePicker({ shows }: ShowtimePickerProps) {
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
            <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-sky-700">
              Box Office
            </p>
            <h2 className="font-serif text-3xl font-semibold text-slate-900">
              Select Date &amp; Showtime
            </h2>
          </div>
          <span className="rounded-full border border-sky-200 bg-sky-50 px-3 py-1 font-mono text-[11px] font-medium text-sky-800">
            {filteredShows.length} screening{filteredShows.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] text-slate-500">
            <Calendar className="h-3.5 w-3.5 text-sky-600" />
            <span>Date</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {dates.length > 1 && (
              <button
                type="button"
                onClick={() => setSelectedDate("ALL")}
                className={`cineva-glass-interactive rounded-xl border px-4 py-2 text-xs font-medium ${
                  activeDate === "ALL"
                    ? "border-sky-600 bg-sky-600 text-white font-semibold shadow-sm"
                    : "border-slate-900/[0.09] bg-white/75 text-slate-700 hover:border-sky-400/50 hover:bg-white"
                }`}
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
                  className={`cineva-glass-interactive rounded-xl border px-4 py-2 text-xs font-medium ${
                    active
                      ? "border-sky-600 bg-sky-600 text-white font-semibold shadow-sm"
                      : "border-slate-900/[0.09] bg-white/75 text-slate-700 hover:border-sky-400/50 hover:bg-white"
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>

        {(formats.length > 2 || languages.length > 2) && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 pt-1">
            {formats.length > 2 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] text-slate-500">
                  <Monitor className="h-3.5 w-3.5 text-sky-600" />
                  <span>Format</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {formats.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setSelectedFormat(f)}
                      className={`cineva-glass-interactive rounded-full border px-3.5 py-1.5 text-xs font-medium ${
                        f === selectedFormat
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-900/[0.09] bg-white/70 text-slate-600 hover:bg-white hover:text-slate-900"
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
                <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] text-slate-500">
                  <Globe className="h-3.5 w-3.5 text-sky-600" />
                  <span>Language</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {languages.map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setSelectedLanguage(lang)}
                      className={`cineva-glass-interactive rounded-full border px-3.5 py-1.5 text-xs font-medium ${
                        lang === selectedLanguage
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-900/[0.09] bg-white/70 text-slate-600 hover:bg-white hover:text-slate-900"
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
          <p className="font-serif text-2xl text-slate-900">
            No showtimes scheduled yet
          </p>
          <p className="text-xs text-slate-500">
            Theater partners can publish screenings for this film in the Theater Portal.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByCinema.map(({ cinema, shows: cinemaShows }) => (
            <div key={cinema.id} className="cineva-panel rounded-3xl p-6">
              <div className="mb-5">
                <h3 className="font-serif text-2xl font-semibold text-slate-900">
                  {cinema.name}
                </h3>
                <p className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                  <MapPin className="h-3.5 w-3.5 text-sky-600" />
                  {cinema.city} — {cinema.address}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {cinemaShows.map((show) => (
                  <Link
                    key={show.id}
                    href={`/shows/${show.id}`}
                    className="cineva-glass-interactive group flex flex-col justify-between rounded-2xl border border-slate-900/[0.09] bg-white/80 p-4 backdrop-blur-md hover:border-sky-400/60 hover:bg-sky-50/70"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-xl font-semibold text-slate-900 group-hover:text-sky-700 transition">
                        {formatShowTime(show.startTime)}
                      </span>
                      <span className="rounded-md bg-sky-100 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-sky-800 font-semibold">
                        {show.format}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                      <span className="truncate">{show.screen.name}</span>
                      <span className="font-mono text-[11px] text-slate-700">
                        {show.language}
                      </span>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-900/[0.07] flex items-center justify-between text-xs">
                      <span className="text-slate-500 font-mono text-[11px]">
                        From {formatCents(getMinPriceCents(show.priceTiers))}
                      </span>
                      <span className="inline-flex items-center gap-0.5 font-semibold text-sky-700">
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
