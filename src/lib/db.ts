import { COLLECTIONS, getFirestoreDb } from "./firebase-admin";

export type UserRole = "USER" | "THEATER_OWNER" | "ADMIN";
export type SeatTier = "STANDARD" | "PREMIUM" | "VIP";
export type BookingStatus = "PENDING" | "CONFIRMED" | "CANCELLED" | "EXPIRED";
export type PaymentStatus = "PENDING" | "SUCCEEDED" | "FAILED" | "REFUNDED";

export interface UserDoc {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  managedCinemaIds?: string[];
  favoriteMoods: string[];
  createdAt: string;
  updatedAt: string;
}

export interface MovieDoc {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  synopsis: string;
  director: string;
  cast: string[];
  genres: string[];
  moodTags: string[];
  durationMinutes: number;
  rating: string;
  releaseDate: string;
  posterUrl: string;
  backdropUrl: string;
  trailerUrl: string;
  accentColor: string;
  secondaryColor: string;
  imdbScore: number;
  featured: boolean;
  embedding: number[];
  spoilerFreeSummary: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewDoc {
  id: string;
  movieId: string;
  userId: string | null;
  authorName: string;
  rating: number;
  content: string;
  hasSpoilers: boolean;
  createdAt: string;
}

export interface CinemaDoc {
  id: string;
  name: string;
  slug: string;
  city: string;
  address: string;
}

export interface ScreenDoc {
  id: string;
  cinemaId: string;
  name: string;
  format: string;
  seatLayout: {
    rows: string[];
    columns: number;
    aisleAfterCols: number[];
    curvature: number;
    screenWidth: number;
    layoutStyle: string;
  };
}

export interface SeatDoc {
  id: string;
  screenId: string;
  rowLabel: string;
  seatNumber: number;
  seatCode: string;
  tier: SeatTier;
  posX: number;
  posY: number;
  posZ: number;
  isAisle: boolean;
  isCouple: boolean;
}

export interface ShowDoc {
  id: string;
  movieId: string;
  screenId: string;
  startTime: string;
  format: string;
  language: string;
  priceTiers: Record<string, number>;
}

export interface BookingSeatEntry {
  id: string;
  seatId: string;
  seatCode: string;
  tier: SeatTier;
  priceCents: number;
  status: "PENDING" | "CONFIRMED" | "CANCELLED";
}

export interface BookingDoc {
  id: string;
  bookingCode: string;
  userId: string | null;
  holderToken: string;
  customerEmail: string | null;
  customerName: string | null;
  showId: string;
  status: BookingStatus;
  totalAmountCents: number;
  currency: string;
  stripeSessionId: string | null;
  qrPayload: string | null;
  seats: BookingSeatEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface PaymentDoc {
  id: string;
  bookingId: string;
  stripeSessionId: string;
  stripePaymentIntentId: string | null;
  stripeEventId: string | null;
  amountCents: number;
  currency: string;
  status: PaymentStatus;
  rawEventType: string | null;
  createdAt: string;
  updatedAt: string;
}

export async function getUserByEmail(email: string): Promise<UserDoc | null> {
  const db = getFirestoreDb();
  const normalized = email.trim().toLowerCase();
  const snap = await db
    .collection(COLLECTIONS.users)
    .where("email", "==", normalized)
    .limit(1)
    .get();
  if (snap.empty) return null;
  return snap.docs[0].data() as UserDoc;
}

export async function getUserById(userId: string): Promise<UserDoc | null> {
  const db = getFirestoreDb();
  const doc = await db.collection(COLLECTIONS.users).doc(userId).get();
  return doc.exists ? (doc.data() as UserDoc) : null;
}

export async function listMovies(): Promise<MovieDoc[]> {
  const db = getFirestoreDb();
  const snap = await db.collection(COLLECTIONS.movies).get();
  const movies = snap.docs.map((d) => d.data() as MovieDoc);
  return movies.sort((a, b) => {
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    return b.releaseDate.localeCompare(a.releaseDate);
  });
}

export async function getMovieBySlug(slug: string): Promise<MovieDoc | null> {
  const db = getFirestoreDb();
  const snap = await db
    .collection(COLLECTIONS.movies)
    .where("slug", "==", slug)
    .limit(1)
    .get();
  if (snap.empty) return null;
  return snap.docs[0].data() as MovieDoc;
}

export async function getMovieById(movieId: string): Promise<MovieDoc | null> {
  const db = getFirestoreDb();
  const doc = await db.collection(COLLECTIONS.movies).doc(movieId).get();
  return doc.exists ? (doc.data() as MovieDoc) : null;
}

export async function listReviewsForMovie(movieId: string): Promise<ReviewDoc[]> {
  const db = getFirestoreDb();
  const snap = await db
    .collection(COLLECTIONS.reviews)
    .where("movieId", "==", movieId)
    .get();
  const reviews = snap.docs.map((d) => d.data() as ReviewDoc);
  return reviews.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listCinemasMap(): Promise<Map<string, CinemaDoc>> {
  const db = getFirestoreDb();
  const snap = await db.collection(COLLECTIONS.cinemas).get();
  const map = new Map<string, CinemaDoc>();
  for (const d of snap.docs) {
    const c = d.data() as CinemaDoc;
    map.set(c.id, c);
  }
  return map;
}

export async function listScreensMap(): Promise<Map<string, ScreenDoc>> {
  const db = getFirestoreDb();
  const snap = await db.collection(COLLECTIONS.screens).get();
  const map = new Map<string, ScreenDoc>();
  for (const d of snap.docs) {
    const s = d.data() as ScreenDoc;
    map.set(s.id, s);
  }
  return map;
}

export async function listSeatsForScreen(screenId: string): Promise<SeatDoc[]> {
  const db = getFirestoreDb();
  const snap = await db
    .collection(COLLECTIONS.seats)
    .where("screenId", "==", screenId)
    .get();
  const seats = snap.docs.map((d) => d.data() as SeatDoc);
  return seats.sort((a, b) => {
    if (a.rowLabel !== b.rowLabel) return a.rowLabel.localeCompare(b.rowLabel);
    return a.seatNumber - b.seatNumber;
  });
}

export async function getShowById(showId: string): Promise<ShowDoc | null> {
  const db = getFirestoreDb();
  const doc = await db.collection(COLLECTIONS.shows).doc(showId).get();
  return doc.exists ? (doc.data() as ShowDoc) : null;
}

export async function listShowsForMovie(movieId: string): Promise<ShowDoc[]> {
  const db = getFirestoreDb();
  const snap = await db
    .collection(COLLECTIONS.shows)
    .where("movieId", "==", movieId)
    .get();
  const shows = snap.docs.map((d) => d.data() as ShowDoc);
  return shows.sort((a, b) => a.startTime.localeCompare(b.startTime));
}

export async function listUpcomingShowsForMovie(
  movieId: string
): Promise<ShowDoc[]> {
  const cutoffIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const shows = await listShowsForMovie(movieId);
  return shows.filter((s) => s.startTime >= cutoffIso);
}

export async function listAllShows(): Promise<ShowDoc[]> {
  const db = getFirestoreDb();
  const snap = await db.collection(COLLECTIONS.shows).get();
  const shows = snap.docs.map((d) => d.data() as ShowDoc);
  return shows.sort((a, b) => a.startTime.localeCompare(b.startTime));
}

export async function getBookingByCode(
  bookingCode: string
): Promise<BookingDoc | null> {
  const db = getFirestoreDb();
  const snap = await db
    .collection(COLLECTIONS.bookings)
    .where("bookingCode", "==", bookingCode)
    .limit(1)
    .get();
  if (snap.empty) return null;
  return snap.docs[0].data() as BookingDoc;
}

export async function listBookingsForUser(userId: string): Promise<BookingDoc[]> {
  const db = getFirestoreDb();
  const snap = await db
    .collection(COLLECTIONS.bookings)
    .where("userId", "==", userId)
    .get();
  const bookings = snap.docs.map((d) => d.data() as BookingDoc);
  return bookings.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
