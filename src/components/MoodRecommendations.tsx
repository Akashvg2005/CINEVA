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

interface RecommendationItem {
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

export function MoodRecommendations() {
  const [selectedMoods, setSelectedMoods] = useState<string[]>([
    "atmospheric",
    "cosmic",
  ]);
  const [items, setItems] = useState<RecommendationItem[]>([]);
  const [watchedCount, setWatchedCount] = useState(0);

  useEffect(() => {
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
  }, [selectedMoods]);

  const toggleMood = (mood: string) => {
    setSelectedMoods((prev) =>
      prev.includes(mood) ? prev.filter((m) => m !== mood) : [...prev, mood].slice(-4)
    );
  };

  return (
    <section
      aria-label="Personalized mood recommendations"
      className="mx-auto max-w-7xl px-4 pb-20 sm:px-6"
    >
      <div className="rounded-3xl border border-white/10 bg-white/[0.02] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.25em] text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              Embedding Taste Engine
            </p>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-white">
              Curated For Your Mood
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Ranked via cosine similarity over mood tags
              {watchedCount > 0
                ? ` and your ${watchedCount} confirmed screening${watchedCount > 1 ? "s" : ""}`
                : " (sign in to blend your watch history)"}
              .
            </p>
          </div>
        </div>

        {/* Mood Tag Picker */}
        <div className="flex flex-wrap gap-2" role="group" aria-label="Select mood tags">
          {PICKABLE_MOODS.map((mood) => {
            const active = selectedMoods.includes(mood);
            return (
              <button
                key={mood}
                type="button"
                aria-pressed={active}
                onClick={() => toggleMood(mood)}
                className={`rounded-full px-3.5 py-1.5 text-xs capitalize transition ${
                  active
                    ? "bg-amber-400 text-black font-semibold"
                    : "border border-white/15 bg-black/40 text-zinc-300 hover:border-white/30"
                }`}
              >
                {mood}
              </button>
            );
          })}
        </div>

        {/* Ranked Recommendations */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {items.map((item) => (
            <Link
              key={item.movie.id}
              href={`/movies/${item.movie.slug}`}
              className="group rounded-2xl border border-white/10 bg-black/40 p-3 transition hover:border-white/30"
            >
              <div className="relative aspect-[2/3] overflow-hidden rounded-xl">
                <img
                  src={item.movie.posterUrl}
                  alt={item.movie.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <span
                  className="absolute top-2.5 right-2.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold text-black"
                  style={{ backgroundColor: item.movie.accentColor }}
                >
                  {item.matchPercent}% match
                </span>
              </div>
              <div className="mt-3 space-y-1">
                <h3 className="font-serif text-lg font-semibold text-white truncate">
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
