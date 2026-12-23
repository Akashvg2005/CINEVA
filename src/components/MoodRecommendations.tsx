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
      <div className="cineva-panel rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.26em] text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              Personal Curator
            </p>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-white">
              Curated For Your Mood
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Pick up to 4 moods to discover films matching tonight&apos;s vibe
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
                className={`cineva-jelly rounded-full px-4 py-1.5 text-xs capitalize backdrop-blur-xl ${
                  active
                    ? "border border-amber-300/65 bg-amber-400/28 text-amber-50 font-semibold shadow-[0_0_22px_-6px_rgba(245,158,11,0.65),inset_0_1px_0_rgba(255,255,255,0.4)]"
                    : "border border-white/14 bg-white/[0.05] text-zinc-300 hover:border-white/30 hover:bg-white/[0.12] hover:text-white"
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
              className="group overflow-hidden rounded-2xl border border-white/[0.08] bg-black/35 p-2.5 transition hover:border-white/25 hover:-translate-y-0.5"
            >
              <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-zinc-950">
                <img
                  src={item.movie.posterUrl}
                  alt={item.movie.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <span
                  className="absolute top-2 right-2 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold text-black shadow"
                  style={{ backgroundColor: item.movie.accentColor }}
                >
                  {item.matchPercent}%
                </span>
              </div>
              <div className="mt-2.5 px-1 space-y-0.5">
                <h3 className="font-serif text-base font-semibold text-white truncate">
                  {item.movie.title}
                </h3>
                <p className="text-[11px] text-zinc-400 line-clamp-2">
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
