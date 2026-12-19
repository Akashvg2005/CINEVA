import { generateSimpleText } from "./llm";

export interface ReviewInput {
  authorName: string;
  rating: number;
  content: string;
  hasSpoilers: boolean;
}

const SPOILER_WORDS = /\b(spoiler|twist|ending|dies|killed|reveals|final act|secretly)\b/i;

export async function buildSpoilerFreeSummary(params: {
  movieTitle: string;
  director: string;
  genres: string[];
  moodTags: string[];
  reviews: ReviewInput[];
}): Promise<string> {
  const safeReviews = params.reviews.filter(
    (r) => !r.hasSpoilers && !SPOILER_WORDS.test(r.content)
  );

  if (safeReviews.length === 0) {
    return `Early viewers highlight ${params.movieTitle}'s ${params.moodTags
      .slice(0, 2)
      .join(" and ")} tone and ${params.director}'s distinct visual style. No plot spoilers included.`;
  }

  const avg = (
    safeReviews.reduce((s, r) => s + r.rating, 0) / safeReviews.length
  ).toFixed(1);

  // Use remote LLM if configured
  const llmResult = await generateSimpleText(
    "You summarize cinema reviews in 2-3 crisp sentences. NEVER include any plot spoilers, twists, or character fates. Focus on cinematography, sound, pacing, and mood.",
    `Movie: ${params.movieTitle} (${params.genres.join(", ")}), Director: ${params.director}\nSafe reviews:\n${safeReviews
      .map((r) => `- (${r.rating}/10) ${r.content}`)
      .join("\n")}`
  ).catch(() => ({ text: "", provider: "local" as const }));

  if (llmResult.text.trim().length > 20) {
    return llmResult.text.trim();
  }

  // Deterministic spoiler-free synthesis fallback
  const themes: string[] = [];
  const joined = safeReviews.map((r) => r.content).join(" ").toLowerCase();
  if (/visual|framing|color|optical|cinemat/.test(joined)) {
    themes.push("luminous cinematography and color grading");
  }
  if (/sound|score|atmos|audio|music/.test(joined)) {
    themes.push("immersive theatrical sound design");
  }
  if (/pac|quiet|tension|engross|patient/.test(joined)) {
    themes.push("measured, atmospheric pacing");
  }
  if (/perform|ensemble|chemistry|act/.test(joined)) {
    themes.push("grounded ensemble performances");
  }
  if (themes.length === 0) {
    themes.push("distinctive theatrical craftsmanship");
  }

  return `Spoiler-free consensus (${avg}/10 across ${safeReviews.length} non-spoiler reviews): Viewers praise ${params.movieTitle} for ${themes.join(", ")}. Best suited for audiences seeking ${params.moodTags.slice(0, 3).join(", ")} ${params.genres[0]?.toLowerCase() ?? "cinema"} on a large screen.`;
}
