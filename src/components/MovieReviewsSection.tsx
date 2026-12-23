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
  accentColor = "#e8b86d",
}: {
  slug: string;
  initialSummary: string;
  initialReviews: ReviewDTO[];
  accentColor?: string;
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
    <section className="mt-12 space-y-6" aria-label="Spoiler-free reviews">
      <div
        className="cineva-panel rounded-3xl p-6 sm:p-7 space-y-2.5"
        style={{ borderColor: `${accentColor}33` }}
      >
        <div
          className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em]"
          style={{ color: accentColor }}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Audience Consensus</span>
          <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-0.5 text-[10px] text-emerald-300">
            <ShieldCheck className="h-3 w-3" /> Spoiler-Free
          </span>
        </div>
        <p className="text-sm sm:text-[15px] leading-relaxed text-[#d6d0c6]">
          {summary}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-3">
          <h3 className="font-serif text-2xl font-medium text-[#f3eee6]">
            Audience &amp; Critic Notes ({reviews.length})
          </h3>
          {reviews.length === 0 ? (
            <div className="cineva-panel rounded-2xl p-8 text-center text-xs text-[#a39e95]">
              No reviews yet. Leave the first note.
            </div>
          ) : (
            <div className="space-y-3">
              {reviews.map((rev) => {
                const hidden = rev.hasSpoilers && !revealedIds[rev.id];
                return (
                  <div
                    key={rev.id}
                    className="cineva-panel rounded-2xl p-5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[#f3eee6]">
                        {rev.authorName}
                      </span>
                      <div className="flex items-center gap-2">
                        {rev.hasSpoilers && (
                          <span className="rounded-full bg-rose-500/15 border border-rose-500/25 px-2 py-0.5 font-mono text-[10px] text-rose-300">
                            Spoilers
                          </span>
                        )}
                        <span
                          className="inline-flex items-center gap-1 font-mono text-xs tabular-nums"
                          style={{ color: accentColor }}
                        >
                          <Star className="h-3 w-3 fill-current" />
                          {rev.rating}/10
                        </span>
                      </div>
                    </div>

                    {hidden ? (
                      <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#0b0b10] p-3 text-xs text-[#a39e95]">
                        <span>Hidden to protect plot twists.</span>
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedIds((p) => ({ ...p, [rev.id]: true }))
                          }
                          className="inline-flex items-center gap-1 font-medium hover:underline"
                          style={{ color: accentColor }}
                        >
                          <Eye className="h-3.5 w-3.5" /> Reveal
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-sm leading-relaxed text-[#c9c3b8]">
                          {rev.content}
                        </p>
                        {rev.hasSpoilers && (
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedIds((p) => ({ ...p, [rev.id]: false }))
                            }
                            className="inline-flex items-center gap-1 text-[11px] text-[#a39e95] hover:text-[#f3eee6]"
                          >
                            <EyeOff className="h-3 w-3" /> Hide Spoiler
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="cineva-panel h-fit rounded-3xl p-6 space-y-3.5"
        >
          <h4 className="flex items-center gap-2 font-serif text-xl font-medium text-[#f3eee6]">
            <MessageSquarePlus className="h-4 w-4" style={{ color: accentColor }} />
            Add a Review
          </h4>
          <div className="cineva-input-wrap">
            <input
              type="text"
              required
              placeholder="Your Name"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              className="cineva-input w-full rounded-[14px] px-3.5 py-2.5 text-xs"
            />
          </div>
          <label className="flex items-center justify-between text-xs text-[#a39e95]">
            <span>Rating</span>
            <select
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className="cineva-input rounded-lg px-2.5 py-1 text-xs font-mono"
            >
              {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n}/10
                </option>
              ))}
            </select>
          </label>
          <div className="cineva-input-wrap">
            <textarea
              required
              minLength={10}
              rows={3}
              placeholder="Share your thoughts on cinematography, sound, pacing..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="cineva-input w-full rounded-[14px] px-3.5 py-2.5 text-xs"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-[#a39e95] cursor-pointer">
            <input
              type="checkbox"
              checked={hasSpoilers}
              onChange={(e) => setHasSpoilers(e.target.checked)}
              className="accent-[#e8b86d]"
            />
            Contains plot spoilers
          </label>
          <button
            type="submit"
            disabled={submitting}
            className="cineva-btn-primary w-full py-2.5 text-xs disabled:opacity-50"
          >
            {submitting ? "Posting..." : "Publish Review"}
          </button>
        </form>
      </div>
    </section>
  );
}
