"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { EASE_OUT, UI_SPRING } from "@/lib/motion";
import { CountUp } from "./CountUp";
import { MovieCard } from "./MovieCard";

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
  const [loading, setLoading] = useState(false);
  const [hasUserChanged, setHasUserChanged] = useState(false);

  useEffect(() => {
    if (!hasUserChanged && initialItems.length > 0) return;
    const query = selectedMoods.join(",");
    let cancelled = false;
    setLoading(true);
    fetch(`/api/recommendations?moods=${encodeURIComponent(query)}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        setItems(d.recommendations ?? []);
        setWatchedCount(d.watchedCount ?? 0);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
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
      className="mx-auto max-w-7xl px-4 pb-24 sm:px-6"
    >
      <div className="cineva-panel rounded-3xl p-6 sm:p-10 space-y-7">
        <div className="space-y-2">
          <p
            className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em]"
            style={{ color: "var(--cineva-accent)" }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Personal Curator
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-medium tracking-[-0.02em] text-[#f3eee6]">
            Curated For Your Mood
          </h2>
          <motion.div
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.7, ease: EASE_OUT }}
            className="h-[1.5px] w-16 origin-left"
            style={{ backgroundColor: "var(--cineva-accent)" }}
          />
          <p className="pt-1 text-xs text-[#a39e95]">
            Choose up to 4 moods to tailor the program
            {watchedCount > 0
              ? ` alongside your ${watchedCount} confirmed visit${watchedCount > 1 ? "s" : ""}`
              : ""}
            .
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Select mood tags">
          {PICKABLE_MOODS.map((mood) => {
            const active = selectedMoods.includes(mood);
            return (
              <motion.button
                key={mood}
                type="button"
                aria-pressed={active}
                onClick={() => toggleMood(mood)}
                animate={{ scale: active ? 1 : 0.98 }}
                whileTap={{ scale: 0.95 }}
                transition={UI_SPRING}
                className={`rounded-full px-4 py-1.5 text-xs capitalize transition-colors duration-150 ${
                  active
                    ? "bg-[var(--cineva-accent)] text-[#07070a] font-semibold"
                    : "border border-white/[0.09] bg-[#16161d]/75 text-[#a39e95] hover:border-white/25 hover:text-[#f3eee6]"
                }`}
              >
                {mood}
              </motion.button>
            );
          })}
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="cineva-skeleton aspect-[2/3] rounded-[14px]" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
            {items.map((item) => (
              <motion.div key={item.movie.id} layout transition={UI_SPRING} className="space-y-1.5">
                <MovieCard
                  movie={item.movie}
                  metaOverride={item.reasons[0]}
                />
                <div
                  className="font-mono text-[10px] uppercase tracking-[0.12em] px-0.5"
                  style={{ color: item.movie.accentColor }}
                >
                  <CountUp value={item.matchPercent} suffix="% match" duration={500} />
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
