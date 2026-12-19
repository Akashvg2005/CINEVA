import { describe, expect, it } from "vitest";
import { suggestSeats, type SuggestableSeat } from "@/lib/seat-suggestions";
import {
  buildMovieEmbeddingText,
  computeLocalEmbedding,
  cosineSimilarity,
  rankRecommendedMovies,
  type RecommendableMovie,
} from "@/lib/embeddings";
import { buildSpoilerFreeSummary } from "@/lib/review-summary";
import {
  executeHoldSeats,
  parseBookingRequestLocally,
} from "@/lib/assistant-tools";
import { derivePaletteAndMoods } from "@/lib/tmdb";

function makeGridSeats(): SuggestableSeat[] {
  const seats: SuggestableSeat[] = [];
  const rows = ["A", "B", "C", "D", "E", "F"];
  for (let r = 0; r < rows.length; r++) {
    for (let c = 1; c <= 10; c++) {
      seats.push({
        id: `${rows[r]}${c}`,
        rowLabel: rows[r],
        seatNumber: c,
        seatCode: `${rows[r]}${c}`,
        tier: r >= 4 ? "VIP" : r >= 2 ? "PREMIUM" : "STANDARD",
        posX: (c - 5.5) * 1.1,
        posY: r * 0.4,
        posZ: r * 1.4,
        isAisle: c === 1 || c === 5 || c === 6 || c === 10,
        isCouple: r === 5,
        priceCents: r >= 4 ? 2800 : 1800,
        status: "AVAILABLE",
      });
    }
  }
  return seats;
}

describe("Seat Suggestion Engine", () => {
  it("recommends centered sweet-spot contiguous seats without crossing aisles", () => {
    const seats = makeGridSeats();
    const res = suggestSeats({
      seats,
      aisleAfterCols: [5],
      count: 2,
      preference: "center",
    });

    expect(res.length).toBeGreaterThan(0);
    const top = res[0].seats.map((s) => s.seatCode);
    // Should not cross aisle between col 5 and col 6
    expect(top).not.toEqual(["D5", "D6"]);
    expect(top).not.toEqual(["E5", "E6"]);
    // Should pick middle rows (D or E) near center (4-5 or 6-7)
    expect(["D", "E"]).toContain(res[0].seats[0].rowLabel);
  });

  it("prioritizes aisle seats for aisle preference and couple rows for couples preference", () => {
    const seats = makeGridSeats();
    const aisleRes = suggestSeats({
      seats,
      aisleAfterCols: [5],
      count: 2,
      preference: "aisle",
    });
    expect(aisleRes[0].seats.some((s) => s.isAisle)).toBe(true);

    const coupleRes = suggestSeats({
      seats,
      aisleAfterCols: [5],
      count: 2,
      preference: "couples",
    });
    expect(coupleRes[0].seats.every((s) => s.isCouple)).toBe(true);
  });

  it("recommends quiet back rows with lowest occupancy", () => {
    const seats = makeGridSeats().map((s) =>
      s.rowLabel === "D" || s.rowLabel === "E"
        ? { ...s, status: "BOOKED" as const }
        : s
    );
    const quietRes = suggestSeats({
      seats,
      aisleAfterCols: [5],
      count: 2,
      preference: "quiet",
    });
    expect(quietRes[0].seats[0].rowLabel).toBe("F");
  });
});

describe("Embeddings & Personalized Recommendations", () => {
  it("ranks movies matching mood tags and watch history higher", () => {
    const m1: RecommendableMovie = {
      id: "m1",
      slug: "glass-meridian",
      title: "Glass Meridian",
      tagline: "Beyond the horizon.",
      posterUrl: "/posters/glass-meridian.svg",
      accentColor: "#38BDF8",
      secondaryColor: "#0B2447",
      genres: ["Sci-Fi", "Thriller"],
      moodTags: ["cosmic", "tense", "immersive"],
      imdbScore: 8.8,
      durationMinutes: 152,
      rating: "PG-13",
      synopsis: "Orbital observatory engineers drift through space.",
      director: "Kenji Takahashi",
      embedding: [],
    };
    m1.embedding = computeLocalEmbedding(buildMovieEmbeddingText(m1));

    const m2: RecommendableMovie = {
      id: "m2",
      slug: "paper-lanterns",
      title: "Paper Lanterns",
      tagline: "Seven nights in Kyoto.",
      posterUrl: "/posters/paper-lanterns-kyoto.svg",
      accentColor: "#FBBF24",
      secondaryColor: "#451A12",
      genres: ["Drama", "Family"],
      moodTags: ["warm", "heartfelt", "quiet"],
      imdbScore: 8.3,
      durationMinutes: 124,
      rating: "PG",
      synopsis: "Three sisters reunite at a riverside tea house.",
      director: "Haruka Sato",
      embedding: [],
    };
    m2.embedding = computeLocalEmbedding(buildMovieEmbeddingText(m2));

    expect(cosineSimilarity(m1.embedding, m1.embedding)).toBeCloseTo(1, 4);

    const ranked = rankRecommendedMovies({
      candidates: [m2, m1],
      watchedMovies: [],
      selectedMoods: ["cosmic", "tense"],
    });

    expect(ranked[0].movie.id).toBe("m1");
  });
});

describe("Spoiler-Free Review Summary & Assistant Guardrails", () => {
  it("strips spoiler reviews from the spoiler-free summary", async () => {
    const summary = await buildSpoilerFreeSummary({
      movieTitle: "Nocturne in Amber",
      director: "Clara Vance",
      genres: ["Neo-Noir"],
      moodTags: ["atmospheric"],
      reviews: [
        {
          authorName: "Critic",
          rating: 9,
          hasSpoilers: false,
          content: "Luminous framing and tactile sound design.",
        },
        {
          authorName: "Leaker",
          rating: 10,
          hasSpoilers: true,
          content: "SPOILER: The villain dies in the burning cinema vault!",
        },
      ],
    });

    expect(summary.toLowerCase()).not.toContain("villain");
    expect(summary.toLowerCase()).not.toContain("dies");
    expect(summary).toContain("Nocturne in Amber");
  });

  it("parses natural-language booking requests and requires confirmation before holding seats", async () => {
    const parsed = parseBookingRequestLocally(
      "two seats for the 7pm show this Friday near the center"
    );
    expect(parsed.partySize).toBe(2);
    expect(parsed.targetHour).toBe(19);
    expect(parsed.date).toBe("friday");
    expect(parsed.preference).toBe("center");
    expect(parsed.isConfirmingHold).toBe(false);

    const guardRes = await executeHoldSeats(
      {
        showId: "show-1",
        seatIds: ["seat-1", "seat-2"],
        confirmed: false,
      },
      "holder-token-123"
    );
    expect("requiresConfirmation" in guardRes && guardRes.requiresConfirmation).toBe(
      true
    );
  });

  it("derives poster color grading and mood tags from TMDB genres", () => {
    const scifi = derivePaletteAndMoods(["Science Fiction", "Thriller"]);
    expect(scifi.accent).toBe("#38BDF8");
    expect(scifi.moods).toContain("cosmic");

    const fallback = derivePaletteAndMoods(["Documentary"]);
    expect(fallback.accent).toMatch(/^#[0-9A-F]{6}$/i);
    expect(fallback.moods.length).toBeGreaterThan(0);
  });
});
