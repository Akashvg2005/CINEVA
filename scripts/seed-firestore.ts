import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { CINEMAS_SEED, MOVIES_SEED, SCREENS_SEED } from "../src/lib/catalog-data";
import {
  buildMovieEmbeddingText,
  computeLocalEmbedding,
} from "../src/lib/embeddings";
import { COLLECTIONS, getFirestoreDb } from "../src/lib/firebase-admin";
import type {
  BookingDoc,
  CinemaDoc,
  MovieDoc,
  ReviewDoc,
  ScreenDoc,
  SeatDoc,
  ShowDoc,
  UserDoc,
} from "../src/lib/db";
import { holdDocId } from "../src/lib/seat-holds";

// Load .env when run directly via tsx
const envPath = path.join(process.cwd(), ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) {
      let val = m[2].trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      process.env[m[1]] = val;
    }
  }
}

const LANGUAGES = [
  "English",
  "English",
  "English",
  "French",
  "Japanese",
  "Spanish",
];

function getPriceTiersForFormat(format: string) {
  switch (format) {
    case "IMAX":
      return { STANDARD: 1800, PREMIUM: 2400, VIP: 3400 };
    case "Dolby Atmos":
      return { STANDARD: 1650, PREMIUM: 2250, VIP: 3100 };
    case "35mm":
      return { STANDARD: 1500, PREMIUM: 2000, VIP: 2800 };
    default:
      return { STANDARD: 1400, PREMIUM: 1900, VIP: 2600 };
  }
}

function buildSeedReviewsForMovie(
  title: string,
  director: string,
  genres: string[]
) {
  return [
    {
      authorName: "Sienna Vance (Cahiers Digest)",
      rating: 9,
      hasSpoilers: false,
      content: `${director} crafts ${title} with extraordinary optical restraint—luminous framing, tactile sound design, and patient pacing that rewards big-screen viewing.`,
    },
    {
      authorName: "Marcus Sterling",
      rating: 8,
      hasSpoilers: false,
      content: `An engrossing ${genres[0]?.toLowerCase() ?? "cinematic"} experience. The score swells effortlessly in Dolby Atmos and the ensemble chemistry holds every quiet beat.`,
    },
    {
      authorName: "Elena K.",
      rating: 9,
      hasSpoilers: true,
      content: `SPOILER: That final reveal in the vault when the protagonist burns the reel and walks out into the rain completely reframed the opening act!`,
    },
    {
      authorName: "Devon Patel",
      rating: 8,
      hasSpoilers: false,
      content: `Visually hypnotic color grading and deeply human performances. Best experienced in IMAX or center rows for the immersive audio stage.`,
    },
  ];
}

async function clearCollection(collectionName: string) {
  const db = getFirestoreDb();
  const snap = await db.collection(collectionName).get();
  if (snap.empty) return;
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = db.batch();
    snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
}

async function writeInBatches(
  writes: Array<{ collection: string; id: string; data: unknown }>
) {
  const db = getFirestoreDb();
  for (let i = 0; i < writes.length; i += 400) {
    const batch = db.batch();
    for (const item of writes.slice(i, i + 400)) {
      batch.set(db.collection(item.collection).doc(item.id), item.data);
    }
    await batch.commit();
  }
}

async function main() {
  console.log("Seeding CINEVA Cloud Firestore database...");
  const nowIso = new Date().toISOString();

  // Clear existing collections for idempotent re-seeding
  await Promise.all([
    clearCollection(COLLECTIONS.reviews),
    clearCollection(COLLECTIONS.payments),
    clearCollection(COLLECTIONS.bookings),
    clearCollection(COLLECTIONS.confirmedSeatLocks),
    clearCollection(COLLECTIONS.seatHolds),
    clearCollection(COLLECTIONS.shows),
    clearCollection(COLLECTIONS.seats),
    clearCollection(COLLECTIONS.screens),
    clearCollection(COLLECTIONS.cinemas),
    clearCollection(COLLECTIONS.movies),
  ]);

  // Users
  const demoPasswordHash = await bcrypt.hash("cineva123", 10);
  const ownerPasswordHash = await bcrypt.hash("owner123", 10);
  const adminPasswordHash = await bcrypt.hash("admin123", 10);

  const demoUser: UserDoc = {
    id: "usr_demo_cineva",
    name: "Alex Rivera",
    email: "demo@cineva.film",
    passwordHash: demoPasswordHash,
    role: "USER",
    managedCinemaIds: [],
    favoriteMoods: ["atmospheric", "cosmic", "slow-burn"],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const ownerUser: UserDoc = {
    id: "usr_owner_lumiere",
    name: "Lumière Grand Director",
    email: "owner@cineva.film",
    passwordHash: ownerPasswordHash,
    role: "THEATER_OWNER",
    managedCinemaIds: ["cin_cineva-lumiere-grand"],
    favoriteMoods: ["atmospheric", "visual"],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const adminUser: UserDoc = {
    id: "usr_admin_cineva",
    name: "CINEVA Curator",
    email: "admin@cineva.film",
    passwordHash: adminPasswordHash,
    role: "ADMIN",
    managedCinemaIds: [
      "cin_cineva-lumiere-grand",
      "cin_cineva-elysium-dome",
      "cin_cineva-solaris-pavilion",
    ],
    favoriteMoods: ["atmospheric", "visual"],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const writes: Array<{ collection: string; id: string; data: unknown }> = [
    { collection: COLLECTIONS.users, id: demoUser.id, data: demoUser },
    { collection: COLLECTIONS.users, id: ownerUser.id, data: ownerUser },
    { collection: COLLECTIONS.users, id: adminUser.id, data: adminUser },
  ];

  // Movies & Reviews
  const createdMovies: MovieDoc[] = [];
  for (let idx = 0; idx < MOVIES_SEED.length; idx++) {
    const m = MOVIES_SEED[idx];
    const movieId = `mov_${m.slug}`;
    const embedding = computeLocalEmbedding(buildMovieEmbeddingText(m));
    const spoilerFreeSummary = `Critics and audiences praise ${m.title} for ${m.director}'s luminous visual direction, tactile sound design, and resonant performances. Ideal for viewers drawn to ${m.moodTags.slice(0, 3).join(", ")} ${m.genres[0]?.toLowerCase() ?? "cinema"}—no plot twists revealed.`;

    const movie: MovieDoc = {
      id: movieId,
      slug: m.slug,
      title: m.title,
      tagline: m.tagline,
      synopsis: m.synopsis,
      director: m.director,
      cast: m.cast,
      genres: m.genres,
      moodTags: m.moodTags,
      durationMinutes: m.durationMinutes,
      rating: m.rating,
      releaseDate: new Date(m.releaseDate).toISOString(),
      posterUrl: m.posterUrl,
      backdropUrl: m.backdropUrl,
      trailerUrl: m.trailerUrl,
      accentColor: m.accentColor,
      secondaryColor: m.secondaryColor,
      imdbScore: m.imdbScore,
      featured: m.featured,
      embedding,
      spoilerFreeSummary,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    createdMovies.push(movie);
    writes.push({ collection: COLLECTIONS.movies, id: movie.id, data: movie });

    const reviews = buildSeedReviewsForMovie(m.title, m.director, m.genres);
    reviews.forEach((rev, rIdx) => {
      const reviewDoc: ReviewDoc = {
        id: `rev_${movie.slug}_${rIdx + 1}`,
        movieId: movie.id,
        userId: null,
        authorName: rev.authorName,
        rating: rev.rating,
        content: rev.content,
        hasSpoilers: rev.hasSpoilers,
        createdAt: nowIso,
      };
      writes.push({
        collection: COLLECTIONS.reviews,
        id: reviewDoc.id,
        data: reviewDoc,
      });
    });
  }

  // Cinemas
  const cinemaMap = new Map<string, string>();
  for (const c of CINEMAS_SEED) {
    const cinema: CinemaDoc = {
      id: `cin_${c.slug}`,
      slug: c.slug,
      name: c.name,
      city: c.city,
      address: c.address,
    };
    cinemaMap.set(c.slug, cinema.id);
    writes.push({ collection: COLLECTIONS.cinemas, id: cinema.id, data: cinema });
  }

  // Screens & Seats
  const createdScreens: ScreenDoc[] = [];
  const seatsByScreen = new Map<string, SeatDoc[]>();

  SCREENS_SEED.forEach((s, sIdx) => {
    const cinemaId = cinemaMap.get(s.cinemaSlug);
    if (!cinemaId) throw new Error(`Missing cinema ${s.cinemaSlug}`);

    const screenId = `scr_${sIdx + 1}`;
    const screen: ScreenDoc = {
      id: screenId,
      cinemaId,
      name: s.name,
      format: s.format,
      seatLayout: s.seatLayout,
    };
    createdScreens.push(screen);
    writes.push({ collection: COLLECTIONS.screens, id: screen.id, data: screen });

    const screenSeats: SeatDoc[] = s.seats.map((seat) => ({
      id: `seat_${screenId}_${seat.seatCode}`,
      screenId,
      rowLabel: seat.rowLabel,
      seatNumber: seat.seatNumber,
      seatCode: seat.seatCode,
      tier: seat.tier,
      posX: seat.posX,
      posY: seat.posY,
      posZ: seat.posZ,
      isAisle: seat.isAisle,
      isCouple: seat.isCouple,
    }));
    seatsByScreen.set(screenId, screenSeats);

    for (const seat of screenSeats) {
      writes.push({ collection: COLLECTIONS.seats, id: seat.id, data: seat });
    }
  });

  // 7 days of showtimes
  const baseDate = new Date();
  baseDate.setHours(0, 0, 0, 0);

  const dailySlots = [
    { hour: 13, minute: 15 },
    { hour: 16, minute: 30 },
    { hour: 19, minute: 0 },
    { hour: 21, minute: 45 },
  ];

  const createdShows: ShowDoc[] = [];
  let showCounter = 0;

  for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
    for (let screenIdx = 0; screenIdx < createdScreens.length; screenIdx++) {
      const screen = createdScreens[screenIdx];
      for (let slotIdx = 0; slotIdx < dailySlots.length; slotIdx++) {
        const movieIndex =
          (dayOffset * 3 + screenIdx * 2 + slotIdx) % createdMovies.length;
        const movie = createdMovies[movieIndex];
        const slot = dailySlots[slotIdx];

        const startTime = new Date(baseDate);
        startTime.setDate(baseDate.getDate() + dayOffset);
        startTime.setHours(slot.hour, slot.minute, 0, 0);

        const formatOptions =
          screen.format === "IMAX"
            ? ["IMAX", "IMAX 3D"]
            : screen.format === "Dolby Atmos"
              ? ["Dolby Atmos", "2D"]
              : screen.format === "35mm"
                ? ["35mm", "2D"]
                : ["2D", "3D"];

        const format =
          formatOptions[(dayOffset + slotIdx) % formatOptions.length];
        const language =
          movie.slug === "paper-lanterns-kyoto"
            ? slotIdx % 2 === 0
              ? "Japanese"
              : "English"
            : movie.slug === "silver-overture"
              ? slotIdx % 2 === 0
                ? "French"
                : "English"
              : LANGUAGES[(movieIndex + slotIdx) % LANGUAGES.length];

        showCounter++;
        const show: ShowDoc = {
          id: `shw_${String(showCounter).padStart(3, "0")}`,
          movieId: movie.id,
          screenId: screen.id,
          startTime: startTime.toISOString(),
          format,
          language,
          priceTiers: getPriceTiersForFormat(format),
        };
        createdShows.push(show);
        writes.push({ collection: COLLECTIONS.shows, id: show.id, data: show });
      }
    }
  }

  // Seed initial occupied seats on first 6 shows
  for (const show of createdShows.slice(0, 6)) {
    const screenSeats = seatsByScreen.get(show.screenId) ?? [];
    const sampleSeats = screenSeats.filter((s) =>
      ["E5", "E6", "D4", "D5"].includes(s.seatCode)
    );
    if (sampleSeats.length === 0) continue;

    const total = sampleSeats.reduce(
      (sum, s) => sum + (show.priceTiers[s.tier] ?? 1500),
      0
    );
    const code = `CNV-SEED-${show.id.slice(-3).toUpperCase()}`;
    const bookingId = `bkg_seed_${show.id}`;

    const booking: BookingDoc = {
      id: bookingId,
      bookingCode: code,
      userId: demoUser.id,
      holderToken: `seed-${show.id}`,
      customerEmail: demoUser.email,
      customerName: demoUser.name,
      showId: show.id,
      status: "CONFIRMED",
      totalAmountCents: total,
      currency: "usd",
      stripeSessionId: null,
      qrPayload: JSON.stringify({ bookingCode: code, showId: show.id }),
      seats: sampleSeats.map((s) => ({
        id: `bs_${show.id}_${s.seatCode}`,
        seatId: s.id,
        seatCode: s.seatCode,
        tier: s.tier,
        priceCents: show.priceTiers[s.tier] ?? 1500,
        status: "CONFIRMED",
      })),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    writes.push({
      collection: COLLECTIONS.bookings,
      id: booking.id,
      data: booking,
    });

    for (const s of sampleSeats) {
      writes.push({
        collection: COLLECTIONS.confirmedSeatLocks,
        id: holdDocId(show.id, s.id),
        data: {
          showId: show.id,
          seatId: s.id,
          bookingId: booking.id,
          confirmedAt: nowIso,
        },
      });
    }
  }

  await writeInBatches(writes);

  console.log(
    `Seeded Firestore with ${createdMovies.length} movies, ${CINEMAS_SEED.length} cinemas, ${createdScreens.length} screens, ${createdShows.length} shows.`
  );
}

main().catch((err) => {
  console.error("Firestore seed failed:", err);
  process.exit(1);
});
