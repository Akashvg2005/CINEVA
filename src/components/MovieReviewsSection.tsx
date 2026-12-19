"use client";

import { useState } from "react";
import { Eye, EyeOff, MessageSquarePlus, ShieldCheck, Sparkles, Star } from "lucide-react";

export interface ReviewDTO {
  id: string;
  authorName: string;
  rating: number;
  content: string;
  hasSpoilers: boolean;
  createdAt: string;
}

export function MovieReviewsSection({
  slug,
  initialSummary,
  initialReviews,
  accentColor,
}: {
  slug: string;
  initialSummary: string;
  initialReviews: ReviewDTO[];
  accentColor: string;
}) {
  const [summary, setSummary] = useState(initialSummary);
  const [reviews, setReviews] = useState<ReviewDTO[]>(initialReviews);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const [authorName, setAuthorName] = useState("");
  const [rating, setRating] = useState(9);
  const [content, setContent] = useState("");
  const [hasSpoilers, setHasSpoilers] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authorName.trim() || content.trim().length < 10) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/movies/${encodeURIComponent(slug)}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ authorName, rating, content, hasSpoilers }),
      });
      if (res.ok) {
        const data = await res.json();
        setReviews((prev) => [data.review, ...prev]);
        if (data.spoilerFreeSummary) setSummary(data.spoilerFreeSummary);
        setAuthorName("");
        setContent("");
        setHasSpoilers(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mt-14 space-y-8" aria-label="Spoiler-free reviews">
      {/* AI Spoiler-Free Consensus Card */}
      <div
        className="rounded-2xl border bg-white/[0.03] p-6 backdrop-blur-md space-y-3"
        style={{ borderColor: `${accentColor}44` }}
      >
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.22em]" style={{ color: accentColor }}>
          <Sparkles className="h-4 w-4" />
          <span>AI Spoiler-Free Summary</span>
          <span className="ml-auto flex items-center gap-1 text-[10px] text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" /> Spoilers Stripped
          </span>
        </div>
        <p className="text-sm sm:text-base leading-relaxed text-zinc-200">
          {summary}
        </p>
      </div>

      {/* Reviews Grid + Write Form */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <h3 className="font-serif text-2xl text-white">
            Audience & Critic Notes ({reviews.length})
          </h3>
          <div className="space-y-3">
            {reviews.map((rev) => {
              const hidden = rev.hasSpoilers && !revealedIds[rev.id];
              return (
                <div
                  key={rev.id}
                  className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white">
                      {rev.authorName}
                    </span>
                    <div className="flex items-center gap-2">
                      {rev.hasSpoilers && (
                        <span className="rounded-full bg-rose-500/20 px-2 py-0.5 font-mono text-[10px] text-rose-300">
                          Contains Spoilers
                        </span>
                      )}
                      <span className="flex items-center gap-1 font-mono text-xs text-amber-300">
                        <Star className="h-3 w-3 fill-amber-300" />
                        {rev.rating}/10
                      </span>
                    </div>
                  </div>

                  {hidden ? (
                    <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/40 p-3 text-xs text-zinc-400">
                      <span>Hidden to protect plot twists.</span>
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedIds((p) => ({ ...p, [rev.id]: true }))
                        }
                        className="inline-flex items-center gap-1 text-amber-300 hover:underline"
                      >
                        <Eye className="h-3.5 w-3.5" /> Reveal
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-sm text-zinc-300 leading-relaxed">
                        {rev.content}
                      </p>
                      {rev.hasSpoilers && (
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedIds((p) => ({ ...p, [rev.id]: false }))
                          }
                          className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-300"
                        >
                          <EyeOff className="h-3 w-3" /> Hide spoiler
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Add Review Form */}
        <form
          onSubmit={handleSubmit}
          className="h-fit rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-4"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <MessageSquarePlus className="h-4 w-4" style={{ color: accentColor }} />
            <span>Add Your Review</span>
          </div>

          <input
            type="text"
            required
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            placeholder="Your name"
            className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white focus:border-white/40 focus:outline-none"
          />

          <div className="flex items-center justify-between text-xs text-zinc-300">
            <span>Rating: {rating}/10</span>
            <input
              type="range"
              min={1}
              max={10}
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className="w-36 accent-amber-400"
            />
          </div>

          <textarea
            required
            minLength={10}
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Share thoughts on cinematography, pacing, or sound..."
            className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white focus:border-white/40 focus:outline-none"
          />

          <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={hasSpoilers}
              onChange={(e) => setHasSpoilers(e.target.checked)}
              className="rounded border-white/20"
            />
            Contains plot spoilers
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-full py-2.5 text-xs font-semibold text-black transition hover:brightness-110 disabled:opacity-50"
            style={{ backgroundColor: accentColor }}
          >
            {submitting ? "Updating Summary..." : "Publish Review"}
          </button>
        </form>
      </div>
    </section>
  );
}
