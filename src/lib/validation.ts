import { z } from "zod";

export const createHoldSchema = z.object({
  showId: z.string().min(1, "showId is required"),
  seatIds: z
    .array(z.string().min(1))
    .min(1, "Select at least 1 seat")
    .max(8, "You can hold up to 8 seats per order"),
  holderToken: z.string().min(8).max(128).optional(),
});

export const releaseHoldSchema = z.object({
  showId: z.string().min(1),
  seatIds: z.array(z.string().min(1)).min(1).max(8).optional(),
  holderToken: z.string().min(8).max(128),
});

export const checkoutSchema = z.object({
  showId: z.string().min(1),
  seatIds: z.array(z.string().min(1)).min(1).max(8),
  holderToken: z.string().min(8).max(128),
  customerEmail: z.string().email("Please enter a valid email address"),
  customerName: z.string().min(2, "Please enter your name").max(80),
});

export const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  accountType: z.enum(["USER", "THEATER_OWNER"]).default("USER"),
  theaterName: z.string().min(2).max(100).optional(),
  theaterCity: z.string().min(2).max(60).optional(),
  theaterAddress: z.string().min(4).max(160).optional(),
});

export const showFilterSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  format: z.string().min(1).max(40).optional(),
  language: z.string().min(1).max(40).optional(),
});

export const suggestSeatsSchema = z.object({
  count: z.number().int().min(1).max(8).default(2),
  preference: z.enum(["center", "aisle", "couples", "quiet"]).default("center"),
  holderToken: z.string().optional(),
});

export const assistantChatSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(1500),
      })
    )
    .min(1)
    .max(30),
  holderToken: z.string().min(8).max(128),
  pendingProposal: z
    .object({
      showId: z.string().min(1),
      movieTitle: z.string(),
      cinemaName: z.string(),
      timeLabel: z.string(),
      format: z.string(),
      seatIds: z.array(z.string().min(1)).min(1).max(8),
      seatCodes: z.array(z.string().min(1)),
      totalPriceFormatted: z.string(),
      reason: z.string(),
    })
    .nullable()
    .optional(),
});

export const createReviewSchema = z.object({
  authorName: z.string().min(2).max(60),
  rating: z.number().int().min(1).max(10),
  content: z.string().min(10).max(1200),
  hasSpoilers: z.boolean().default(false),
});

export const adminCreateMovieSchema = z.object({
  title: z.string().min(2).max(120),
  tagline: z.string().min(4).max(200),
  synopsis: z.string().min(10).max(2000),
  director: z.string().min(2).max(80),
  cast: z.array(z.string().min(1)).min(1),
  genres: z.array(z.string().min(1)).min(1),
  moodTags: z.array(z.string().min(1)).min(1),
  durationMinutes: z.number().int().min(40).max(360),
  rating: z.string().min(1).max(12),
  releaseDate: z.string().optional(),
  posterUrl: z.string().max(500).optional(),
  backdropUrl: z.string().max(500).optional(),
  trailerUrl: z.string().max(500).optional(),
  imdbUrl: z.string().max(300).optional(),
  imdbScore: z.number().min(0).max(10).optional(),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  featured: z.boolean().default(false),
});

export const theaterCreateMovieSchema = adminCreateMovieSchema.extend({
  preferredScreenIds: z.array(z.string().min(1)).max(20).default([]),
  initialStartTime: z.string().datetime().optional(),
  initialFormat: z.string().min(1).max(40).optional(),
  initialLanguage: z.string().min(1).max(40).optional(),
  priceTiers: z
    .object({
      STANDARD: z.number().int().min(100).max(50000),
      PREMIUM: z.number().int().min(100).max(50000),
      VIP: z.number().int().min(100).max(50000),
    })
    .optional(),
});

export const theaterUpdateMovieMarketingSchema = z.object({
  movieId: z.string().min(1),
  trailerUrl: z.string().max(500).optional(),
  imdbUrl: z.string().max(300).optional(),
  imdbScore: z.number().min(0).max(10).optional(),
  posterUrl: z.string().max(500).optional(),
  backdropUrl: z.string().max(500).optional(),
});

export const theaterCreateCinemaSchema = z.object({
  name: z.string().min(2).max(100),
  city: z.string().min(2).max(60),
  address: z.string().min(4).max(180),
  ownerMode: z.enum(["self", "new_owner", "existing_owner"]).default("self"),
  existingOwnerId: z.string().min(1).optional(),
  newOwner: z
    .object({
      name: z.string().min(2).max(80),
      email: z.string().email(),
      password: z.string().min(6).max(100),
    })
    .optional(),
  createInitialScreen: z.boolean().default(true),
  initialScreenName: z.string().min(2).max(80).default("Main House 4K"),
  initialScreenFormat: z.string().min(1).max(40).default("Dolby Atmos"),
  initialScreenRows: z.number().int().min(4).max(10).default(7),
  initialScreenCols: z.number().int().min(6).max(14).default(10),
});

export const adminCreateShowSchema = z.object({
  movieId: z.string().min(1),
  screenId: z.string().min(1),
  startTime: z.string().datetime(),
  format: z.string().min(1).max(40),
  language: z.string().min(1).max(40),
  priceTiers: z.object({
    STANDARD: z.number().int().min(100).max(50000),
    PREMIUM: z.number().int().min(100).max(50000),
    VIP: z.number().int().min(100).max(50000),
  }),
});

export const adminUpdateShowPricingSchema = z.object({
  showId: z.string().min(1),
  priceTiers: z.object({
    STANDARD: z.number().int().min(100).max(50000),
    PREMIUM: z.number().int().min(100).max(50000),
    VIP: z.number().int().min(100).max(50000),
  }),
});

export const theaterCreateScreenSchema = z.object({
  cinemaId: z.string().min(1),
  name: z.string().min(2).max(80),
  format: z.string().min(1).max(40),
  rowsCount: z.number().int().min(4).max(10).default(6),
  colsCount: z.number().int().min(6).max(14).default(10),
});

export const theaterUpdateShowSchema = z.object({
  showId: z.string().min(1),
  startTime: z.string().datetime().optional(),
  format: z.string().min(1).max(40).optional(),
  language: z.string().min(1).max(40).optional(),
  priceTiers: z
    .object({
      STANDARD: z.number().int().min(100).max(50000),
      PREMIUM: z.number().int().min(100).max(50000),
      VIP: z.number().int().min(100).max(50000),
    })
    .optional(),
});

export const tmdbImportSchema = z.object({
  tmdbId: z.number().int().positive(),
  featured: z.boolean().default(true),
  autoScheduleShows: z.boolean().default(true),
});

export const tmdbSyncSchema = z.object({
  limit: z.number().int().min(1).max(10).default(5),
  autoScheduleShows: z.boolean().default(true),
});

export type CreateHoldInput = z.infer<typeof createHoldSchema>;
export type ReleaseHoldInput = z.infer<typeof releaseHoldSchema>;
export type CheckoutInput = z.infer<typeof checkoutSchema>;
