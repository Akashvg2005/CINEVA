import { z } from "zod";
import {
  getMovieById,
  getShowById,
  listAllShows,
  listCinemasMap,
  listMovies,
  listScreensMap,
  listSeatsForScreen,
  type SeatDoc,
} from "./db";
import { COLLECTIONS, getFirestoreDb } from "./firebase-admin";
import { seatHoldService } from "./seat-holds";
import {
  suggestSeats,
  type SeatPreference,
  type SuggestableSeat,
} from "./seat-suggestions";
import { formatCents, formatShowDate, formatShowTime } from "./format";
import {
  detectLLMProvider,
  generateChatCompletion,
  type LLMChatMessage,
  type LLMToolDefinition,
} from "./llm";

export const searchShowsArgsSchema = z.object({
  movieQuery: z.string().optional(),
  date: z.string().optional(), // YYYY-MM-DD or natural like "friday", "tomorrow", "today"
  targetHour: z.number().min(0).max(23).optional(),
  format: z.string().optional(),
  language: z.string().optional(),
  city: z.string().optional(),
});

export const getSeatSuggestionsArgsSchema = z.object({
  showId: z.string().min(1),
  partySize: z.number().int().min(1).max(8),
  preference: z.enum(["center", "aisle", "couples", "quiet"]).default("center"),
});

export const holdSeatsArgsSchema = z.object({
  showId: z.string().min(1),
  seatIds: z.array(z.string().min(1)).min(1).max(8),
  confirmed: z.boolean(),
});

export const ASSISTANT_TOOLS: LLMToolDefinition[] = [
  {
    name: "search_shows",
    description:
      "Search upcoming movie showtimes by movie title/genre, date (YYYY-MM-DD or day name like Friday), target hour (0-23), format (IMAX, Dolby Atmos, 35mm, 2D, 3D), language, or city.",
    parameters: {
      type: "object",
      properties: {
        movieQuery: { type: "string" },
        date: { type: "string" },
        targetHour: { type: "number" },
        format: { type: "string" },
        language: { type: "string" },
        city: { type: "string" },
      },
    },
  },
  {
    name: "get_seat_suggestions",
    description:
      "Score and suggest contiguous available seats for a specific showId based on partySize (1-8) and preference (center, aisle, couples, quiet).",
    parameters: {
      type: "object",
      required: ["showId", "partySize", "preference"],
      properties: {
        showId: { type: "string" },
        partySize: { type: "number" },
        preference: {
          type: "string",
          enum: ["center", "aisle", "couples", "quiet"],
        },
      },
    },
  },
  {
    name: "hold_seats",
    description:
      "Place a 10-minute seat hold for the user. CRITICAL: Only call this AFTER the user has explicitly confirmed the movie, showtime, and seat codes. Never complete payment.",
    parameters: {
      type: "object",
      required: ["showId", "seatIds", "confirmed"],
      properties: {
        showId: { type: "string" },
        seatIds: { type: "array", items: { type: "string" } },
        confirmed: { type: "boolean" },
      },
    },
  },
];

function resolveTargetDateString(dateInput?: string, now = new Date()): string | null {
  if (!dateInput) return null;
  const cleaned = dateInput.trim().toLowerCase();
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) return cleaned;

  const base = new Date(now);
  base.setHours(0, 0, 0, 0);

  if (cleaned === "today" || cleaned === "tonight") {
    return base.toISOString().slice(0, 10);
  }
  if (cleaned === "tomorrow") {
    base.setDate(base.getDate() + 1);
    return base.toISOString().slice(0, 10);
  }

  const weekdays = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
  ];
  const targetDayIdx = weekdays.findIndex((d) => cleaned.includes(d));
  if (targetDayIdx !== -1) {
    const diff = (targetDayIdx - base.getDay() + 7) % 7;
    base.setDate(base.getDate() + diff);
    return base.toISOString().slice(0, 10);
  }
  return null;
}

export async function executeSearchShows(rawArgs: unknown) {
  const args = searchShowsArgsSchema.parse(rawArgs);
  const now = new Date();
  const minIso = new Date(now.getTime() - 30 * 60 * 1000).toISOString();
  const targetDateStr = resolveTargetDateString(args.date, now);

  const [allShows, moviesList, screensMap, cinemasMap] = await Promise.all([
    listAllShows(),
    listMovies(),
    listScreensMap(),
    listCinemasMap(),
  ]);
  const moviesMap = new Map(moviesList.map((m) => [m.id, m]));

  const filtered = allShows.filter((s) => {
    if (s.startTime < minIso) return false;
    if (
      args.format &&
      !s.format.toLowerCase().includes(args.format.toLowerCase())
    ) {
      return false;
    }
    if (
      args.language &&
      !s.language.toLowerCase().includes(args.language.toLowerCase())
    ) {
      return false;
    }
    const movie = moviesMap.get(s.movieId);
    const screen = screensMap.get(s.screenId);
    const cinema = screen ? cinemasMap.get(screen.cinemaId) : undefined;
    if (!movie || !screen || !cinema) return false;

    if (args.movieQuery) {
      const q = args.movieQuery.toLowerCase();
      const hit =
        movie.title.toLowerCase().includes(q) ||
        movie.genres.some((g) => g.toLowerCase().includes(q)) ||
        movie.moodTags.some((m) => m.toLowerCase().includes(q));
      if (!hit) return false;
    }
    if (args.city && !cinema.city.toLowerCase().includes(args.city.toLowerCase())) {
      return false;
    }
    if (targetDateStr && s.startTime.slice(0, 10) !== targetDateStr) {
      return false;
    }
    return true;
  });

  const sorted =
    args.targetHour !== undefined
      ? [...filtered].sort((a, b) => {
          const dA = new Date(a.startTime);
          const dB = new Date(b.startTime);
          const diffA = Math.abs(dA.getHours() - args.targetHour!);
          const diffB = Math.abs(dB.getHours() - args.targetHour!);
          return diffA - diffB || dA.getTime() - dB.getTime();
        })
      : filtered;

  return {
    matches: sorted.slice(0, 6).map((s) => {
      const movie = moviesMap.get(s.movieId)!;
      const screen = screensMap.get(s.screenId)!;
      const cinema = cinemasMap.get(screen.cinemaId)!;
      return {
        showId: s.id,
        movieTitle: movie.title,
        movieSlug: movie.slug,
        cinemaName: cinema.name,
        city: cinema.city,
        screenName: screen.name,
        format: s.format,
        language: s.language,
        startTime: s.startTime,
        dateLabel: formatShowDate(s.startTime),
        timeLabel: formatShowTime(s.startTime),
        priceTiers: s.priceTiers,
      };
    }),
  };
}

export async function executeGetSeatSuggestions(
  rawArgs: unknown,
  holderToken: string
) {
  const args = getSeatSuggestionsArgsSchema.parse(rawArgs);
  const show = await getShowById(args.showId);
  if (!show) {
    return { error: "Showtime not found", suggestions: [] };
  }

  const [movie, screensMap, cinemasMap, screenSeats, availability] =
    await Promise.all([
      getMovieById(show.movieId),
      listScreensMap(),
      listCinemasMap(),
      listSeatsForScreen(show.screenId),
      seatHoldService.getActiveAvailability(args.showId),
    ]);

  const screen = screensMap.get(show.screenId);
  const cinema = screen ? cinemasMap.get(screen.cinemaId) : undefined;
  if (!movie || !screen || !cinema) {
    return { error: "Showtime metadata incomplete", suggestions: [] };
  }

  const bookedSet = new Set(availability.bookedSeatIds);
  const heldMap = new Map(availability.heldSeats.map((h) => [h.seatId, h]));
  const priceTiers = show.priceTiers;

  const seats: SuggestableSeat[] = screenSeats.map((seat) => {
    const hold = heldMap.get(seat.id);
    let status: SuggestableSeat["status"] = "AVAILABLE";
    if (bookedSet.has(seat.id)) status = "BOOKED";
    else if (hold) status = hold.holderToken === holderToken ? "HELD_BY_YOU" : "HELD";
    return {
      id: seat.id,
      rowLabel: seat.rowLabel,
      seatNumber: seat.seatNumber,
      seatCode: seat.seatCode,
      tier: seat.tier,
      posX: seat.posX,
      posY: seat.posY,
      posZ: seat.posZ,
      isAisle: seat.isAisle,
      isCouple: seat.isCouple,
      priceCents: priceTiers[seat.tier] ?? 1500,
      status,
    };
  });

  const suggestions = suggestSeats({
    seats,
    aisleAfterCols: screen.seatLayout.aisleAfterCols ?? [],
    count: args.partySize,
    preference: args.preference,
    limit: 3,
  });

  return {
    showId: show.id,
    movieTitle: movie.title,
    timeLabel: `${formatShowDate(show.startTime)} at ${formatShowTime(show.startTime)}`,
    cinemaName: cinema.name,
    suggestions: suggestions.map((s) => ({
      seatIds: s.seats.map((x) => x.id),
      seatCodes: s.seats.map((x) => x.seatCode),
      tier: s.seats[0]?.tier ?? "STANDARD",
      totalPriceCents: s.totalPriceCents,
      totalPriceFormatted: formatCents(s.totalPriceCents),
      score: s.score,
      reason: s.reason,
    })),
  };
}

export async function executeHoldSeats(
  rawArgs: unknown,
  holderToken: string,
  userId?: string | null
) {
  const args = holdSeatsArgsSchema.parse(rawArgs);
  if (!args.confirmed) {
    return {
      requiresConfirmation: true,
      message:
        "Confirmation required: Please ask the guest to explicitly confirm before locking seats.",
    };
  }

  const hold = await seatHoldService.acquireHolds({
    showId: args.showId,
    seatIds: args.seatIds,
    holderToken,
    userId,
  });

  const db = getFirestoreDb();
  const seatSnaps = await Promise.all(
    hold.seatIds.map((id) => db.collection(COLLECTIONS.seats).doc(id).get())
  );
  const seatCodes = seatSnaps
    .filter((s) => s.exists)
    .map((s) => (s.data() as SeatDoc).seatCode)
    .sort();

  return {
    held: true,
    showId: hold.showId,
    seatIds: hold.seatIds,
    seatCodes,
    expiresAt: hold.expiresAt.toISOString(),
    checkoutPath: `/shows/${hold.showId}`,
    note: "Seats are held for 10 minutes. Direct the user to the showtime page to complete Stripe checkout themselves.",
  };
}

export interface PendingProposal {
  showId: string;
  movieTitle: string;
  cinemaName: string;
  timeLabel: string;
  format: string;
  seatIds: string[];
  seatCodes: string[];
  totalPriceFormatted: string;
  reason: string;
}

export interface AssistantTurnResponse {
  reply: string;
  provider: string;
  toolsUsed: string[];
  pendingProposal?: PendingProposal | null;
  heldConfirmation?: {
    showId: string;
    seatCodes: string[];
    expiresAt: string;
    checkoutPath: string;
  } | null;
}

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  a: 1,
  single: 1,
  two: 2,
  couple: 2,
  pair: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
};

export function parseBookingRequestLocally(text: string): {
  isConfirmingHold: boolean;
  partySize: number;
  preference: SeatPreference;
  targetHour?: number;
  date?: string;
  format?: string;
  movieQuery?: string;
} {
  const lower = text.toLowerCase().trim();
  const isConfirmingHold =
    /^(yes|yep|yeah|confirm|go ahead|hold them|lock them|book them|sounds good|do it)\b/.test(
      lower
    ) || /\b(please hold|confirm hold|yes,? hold)\b/.test(lower);

  let partySize = 2;
  const digitMatch = lower.match(/\b([1-8])\s*(seats?|tickets?|people|guests?)\b/);
  if (digitMatch) {
    partySize = Number(digitMatch[1]);
  } else {
    for (const [word, num] of Object.entries(NUMBER_WORDS)) {
      if (new RegExp(`\\b${word}\\s*(seats?|tickets?|of us)?\\b`).test(lower)) {
        partySize = num;
        break;
      }
    }
  }

  let preference: SeatPreference = "center";
  if (/\b(aisle|edge|easy exit)\b/.test(lower)) preference = "aisle";
  else if (/\b(couple|couples|date|loveseat|romantic|two of us)\b/.test(lower))
    preference = "couples";
  else if (/\b(quiet|empty|back|balcony|away from|peaceful)\b/.test(lower))
    preference = "quiet";
  else if (/\b(center|middle|best view|sweet spot)\b/.test(lower))
    preference = "center";

  let targetHour: number | undefined;
  const timeMatch = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/);
  if (timeMatch) {
    let h = Number(timeMatch[1]);
    if (timeMatch[3] === "pm" && h < 12) h += 12;
    if (timeMatch[3] === "am" && h === 12) h = 0;
    targetHour = h;
  } else if (/\b(evening|night|late)\b/.test(lower)) {
    targetHour = 19;
  } else if (/\b(afternoon|matinee)\b/.test(lower)) {
    targetHour = 13;
  }

  let date: string | undefined;
  const dateMatch = lower.match(
    /\b(today|tonight|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d{4}-\d{2}-\d{2})\b/
  );
  if (dateMatch) date = dateMatch[1];

  let format: string | undefined;
  if (/\bimax\b/.test(lower)) format = "IMAX";
  else if (/\bdolby\b|\batmos\b/.test(lower)) format = "Dolby Atmos";
  else if (/\b35mm\b/.test(lower)) format = "35mm";
  else if (/\b3d\b/.test(lower)) format = "3D";

  // Extract movie title keywords if mentioned
  const knownKeywords = [
    "nocturne",
    "amber",
    "glass",
    "meridian",
    "velvet",
    "static",
    "cartographer",
    "sea",
    "cinder",
    "crown",
    "lantern",
    "kyoto",
    "neon",
    "requiem",
    "emerald",
    "solstice",
    "silver",
    "overture",
    "parallel",
    "echo",
    "sci-fi",
    "noir",
    "romance",
    "action",
    "drama",
  ];
  const foundKw = knownKeywords.find((kw) => lower.includes(kw));

  return {
    isConfirmingHold,
    partySize,
    preference,
    targetHour,
    date,
    format,
    movieQuery: foundKw,
  };
}

export async function runBookingAssistantTurn(params: {
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  holderToken: string;
  userId?: string | null;
  pendingProposal?: PendingProposal | null;
}): Promise<AssistantTurnResponse> {
  const provider = detectLLMProvider();
  const latestUserText =
    params.messages[params.messages.length - 1]?.content ?? "";
  const toolsUsed: string[] = [];

  // Deterministic Local Tool-Calling Path (or when confirming a pending proposal)
  if (provider === "local") {
    const parsed = parseBookingRequestLocally(latestUserText);

    if (parsed.isConfirmingHold && params.pendingProposal) {
      toolsUsed.push("hold_seats");
      const holdRes = await executeHoldSeats(
        {
          showId: params.pendingProposal.showId,
          seatIds: params.pendingProposal.seatIds,
          confirmed: true,
        },
        params.holderToken,
        params.userId
      );

      if ("held" in holdRes && holdRes.held) {
        return {
          provider: "local",
          toolsUsed,
          pendingProposal: null,
          heldConfirmation: {
            showId: holdRes.showId,
            seatCodes: holdRes.seatCodes,
            expiresAt: holdRes.expiresAt,
            checkoutPath: holdRes.checkoutPath,
          },
          reply: `Done! I've locked seats **${holdRes.seatCodes.join(", ")}** for **${params.pendingProposal.movieTitle}** (${params.pendingProposal.timeLabel}) for 10 minutes. I cannot process payments directly—please click **Open 3D Seat Map & Checkout** below to complete payment securely via Stripe.`,
        };
      }
    }

    // Step 1: search_shows
    toolsUsed.push("search_shows");
    const showResults = await executeSearchShows({
      movieQuery: parsed.movieQuery,
      date: parsed.date,
      targetHour: parsed.targetHour,
      format: parsed.format,
    });

    const topShow = showResults.matches[0];
    if (!topShow) {
      return {
        provider: "local",
        toolsUsed,
        reply:
          "I couldn't find an upcoming screening matching those exact filters. Try mentioning a day (like Friday or tomorrow), a time (like 7pm), or a film title like *Glass Meridian* or *Nocturne in Amber*.",
      };
    }

    // Step 2: get_seat_suggestions
    toolsUsed.push("get_seat_suggestions");
    const seatRes = await executeGetSeatSuggestions(
      {
        showId: topShow.showId,
        partySize: parsed.partySize,
        preference: parsed.preference,
      },
      params.holderToken
    );

    const bestSeats = seatRes.suggestions[0];
    if (!bestSeats) {
      return {
        provider: "local",
        toolsUsed,
        reply: `I found **${topShow.movieTitle}** on **${topShow.dateLabel} at ${topShow.timeLabel}** (${topShow.cinemaName}, ${topShow.format}), but couldn't find ${parsed.partySize} contiguous seats together. Would you like me to check another showtime?`,
      };
    }

    const proposal: PendingProposal = {
      showId: topShow.showId,
      movieTitle: topShow.movieTitle,
      cinemaName: topShow.cinemaName,
      timeLabel: `${topShow.dateLabel} at ${topShow.timeLabel}`,
      format: topShow.format,
      seatIds: bestSeats.seatIds,
      seatCodes: bestSeats.seatCodes,
      totalPriceFormatted: bestSeats.totalPriceFormatted,
      reason: bestSeats.reason,
    };

    return {
      provider: "local",
      toolsUsed,
      pendingProposal: proposal,
      reply: `I found **${topShow.movieTitle}** (${topShow.format}, ${topShow.language}) at **${topShow.cinemaName}** on **${proposal.timeLabel}**.\n\nBest ${parsed.preference} seats for ${parsed.partySize}: **${bestSeats.seatCodes.join(", ")}** (${bestSeats.tier} • ${bestSeats.totalPriceFormatted}) — *${bestSeats.reason}*.\n\nWould you like me to **hold these seats for 10 minutes**? (Reply "yes" or click Confirm Hold below.)`,
    };
  }

  // Remote Provider Tool-Calling Loop (OpenAI / Anthropic / Gemini)
  const systemPrompt = `You are CINEVA's concise theatrical booking assistant.
Available tools: search_shows, get_seat_suggestions, hold_seats.
STRICT RULES:
1. Always call search_shows and get_seat_suggestions before suggesting seats.
2. NEVER call hold_seats unless the user has explicitly confirmed the exact showtime and seats in a previous turn. Always ask for explicit confirmation first!
3. NEVER claim to complete payment or collect card details. After holding seats, instruct the user to finish Stripe checkout at /shows/<showId>.`;

  const conversation: LLMChatMessage[] = [
    { role: "system", content: systemPrompt },
    ...(params.pendingProposal
      ? [
          {
            role: "system" as const,
            content: `Pending proposal awaiting user confirmation: ${JSON.stringify(
              params.pendingProposal
            )}`,
          },
        ]
      : []),
    ...params.messages.map((m) => ({ role: m.role, content: m.content })),
  ];

  let heldConfirmation: AssistantTurnResponse["heldConfirmation"] = null;
  let pendingProposal: PendingProposal | null = params.pendingProposal ?? null;

  for (let round = 0; round < 4; round++) {
    const completion = await generateChatCompletion({
      messages: conversation,
      tools: ASSISTANT_TOOLS,
      provider,
    });

    if (completion.toolCalls.length === 0) {
      return {
        reply: completion.content,
        provider,
        toolsUsed,
        pendingProposal,
        heldConfirmation,
      };
    }

    conversation.push({
      role: "assistant",
      content: completion.content,
      toolCalls: completion.toolCalls,
    });

    for (const tc of completion.toolCalls) {
      toolsUsed.push(tc.name);
      let output: Record<string, unknown> = {};
      if (tc.name === "search_shows") {
        output = await executeSearchShows(tc.arguments);
      } else if (tc.name === "get_seat_suggestions") {
        const res = await executeGetSeatSuggestions(
          tc.arguments,
          params.holderToken
        );
        output = res;
        if (res.suggestions?.[0]) {
          const s0 = res.suggestions[0];
          pendingProposal = {
            showId: res.showId ?? "",
            movieTitle: res.movieTitle ?? "",
            cinemaName: res.cinemaName ?? "",
            timeLabel: res.timeLabel ?? "",
            format: "",
            seatIds: s0.seatIds,
            seatCodes: s0.seatCodes,
            totalPriceFormatted: s0.totalPriceFormatted,
            reason: s0.reason,
          };
        }
      } else if (tc.name === "hold_seats") {
        const holdRes = await executeHoldSeats(
          tc.arguments,
          params.holderToken,
          params.userId
        );
        output = holdRes;
        if ("held" in holdRes && holdRes.held) {
          pendingProposal = null;
          heldConfirmation = {
            showId: holdRes.showId,
            seatCodes: holdRes.seatCodes,
            expiresAt: holdRes.expiresAt,
            checkoutPath: holdRes.checkoutPath,
          };
        }
      }

      conversation.push({
        role: "tool",
        toolCallId: tc.id,
        toolName: tc.name,
        content: JSON.stringify(output),
      });
    }
  }

  return {
    reply:
      "I searched available showtimes and seats—please confirm which seats you'd like me to hold for 10 minutes.",
    provider,
    toolsUsed,
    pendingProposal,
    heldConfirmation,
  };
}
