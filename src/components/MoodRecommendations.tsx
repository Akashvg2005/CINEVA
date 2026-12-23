"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";

const PICKABLE_MOODS = [
  "atmospheric",
  "cosmic",
  "tense",
  "dreamy",
  "intimate",
  "kinetic",
  "quiet",
  "poetic",
  "epic",
  "dark",
];

export interface RecommendationItem {
  movie: {
    id: string;
    slug: string;
    title: string;
    tagline: string;
    posterUrl: string;
    accentColor: string;
    genres: string[];
  };
  matchPercent: number;
  reasons: string[];
}

export function MoodRecommendations({
  initialItems = [],
}: {
  initialItems?: RecommendationItem[];
}) {
  const [selectedMoods, setSelectedMoods] = useState<string[]>([
    "atmospheric",
    "cosmic",
  ]);
  const [items, setItems] = useState<RecommendationItem[]>(initialItems);
  const [watchedCount, setWatchedCount] = useState(0);
  const [hasUserChanged, setHasUserChanged] = useState(false);

  useEffect(() => {
    if (!hasUserChanged && initialItems.length > 0) return;
    const query = selectedMoods.join(",");
    let cancelled = false;
    fetch(`/api/recommendations?moods=${encodeURIComponent(query)}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        setItems(d.recommendations ?? []);
        setWatchedCount(d.watchedCount ?? 0);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedMoods, hasUserChanged, initialItems.length]);

  const toggleMood = (mood: string) => {
    setHasUserChanged(true);
    setSelectedMoods((prev) =>
      prev.includes(mood) ? prev.filter((m) => m !== mood) : [...prev, mood].slice(-4)
    );
  };

  return (
    <section
      aria-label="Personalized mood recommendations"
      className="mx-auto max-w-7xl px-4 pb-20 sm:px-6"
    >
      <div className="cineva-panel rounded-[2rem] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.26em] text-sky-700">
              <Sparkles className="h-3.5 w-3.5" />
              Personal Curator
            </p>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-slate-900">
              Curated For Your Mood
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Select up to 4 moods to discover films matching tonight&apos;s tone
              {watchedCount > 0
                ? ` (plus your ${watchedCount} past visit${watchedCount > 1 ? "s" : ""})`
                : ""}
              .
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Select mood tags">
          {PICKABLE_MOODS.map((mood) => {
            const active = selectedMoods.includes(mood);
            return (
              <button
                key={mood}
                type="button"
                aria-pressed={active}
                onClick={() => toggleMood(mood)}
                className={`cineva-glass-interactive rounded-full border px-4 py-1.5 text-xs font-medium capitalize backdrop-blur-md ${
                  active
                    ? "border-sky-600/60 bg-sky-600 text-white shadow-[0_6px_16px_-8px_rgba(2,132,199,0.5)]"
                    : "border-slate-900/[0.09] bg-white/75 text-slate-600 hover:border-sky-400/40 hover:bg-white hover:text-slate-900"
                }`}
              >
                {mood}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {items.map((item) => (
            <Link
              key={item.movie.id}
              href={`/movies/${item.movie.slug}`}
              className="cineva-glass-interactive group overflow-hidden rounded-2xl border border-white/90 bg-white/75 p-2.5 shadow-[0_10px_28px_-16px_rgba(15,23,42,0.18),0_0_0_1px_rgba(15,23,42,0.05)]"
            >
              <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-slate-900">
                <img
                  src={item.movie.posterUrl}
                  alt={item.movie.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <span className="absolute top-2 right-2 rounded-full bg-white/92 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-700 shadow-sm">
                  {item.matchPercent}%
                </span>
              </div>
              <div className="mt-2.5 px-1 space-y-0.5">
                <h3 className="font-serif text-base font-semibold text-slate-900 truncate group-hover:text-sky-700 transition">
                  {item.movie.title}
                </h3>
                <p className="text-[11px] text-slate-500 line-clamp-2">
                  {item.reasons[0]}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
