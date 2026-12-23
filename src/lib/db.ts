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
  imdbId?: string | null;
  imdbUrl?: string | null;
  accentColor: string;
  secondaryColor: string;
  imdbScore: number;
  featured: boolean;
  embedding: number[];
  spoilerFreeSummary: string | null;
  addedByUserId?: string | null;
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
  seatCount?: number;
  seatLayout: {
    rows: string[];
    columns: number;
    aisleAfterCols: number[];
    curvature: number;
    screenWidth: number;
    layoutStyle: string;
  };
}

export function getScreenSeatCapacity(screen: ScreenDoc): number {
  if (typeof screen.seatCount === "number" && screen.seatCount > 0) {
    return screen.seatCount;
  }
  const rows = screen.seatLayout?.rows?.length ?? 0;
  const cols = screen.seatLayout?.columns ?? 0;
  return rows * cols;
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

// Short-TTL in-process caches to avoid redundant Firestore collection scans during navigation
interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const CATALOG_TTL_MS = 45_000;
const SHOWS_TTL_MS = 15_000;

let moviesCache: CacheEntry<MovieDoc[]> | null = null;
let cinemasCache: CacheEntry<Map<string, CinemaDoc>> | null = null;
let screensCache: CacheEntry<Map<string, ScreenDoc>> | null = null;
let showsCache: CacheEntry<ShowDoc[]> | null = null;
const seatsByScreenCache = new Map<string, CacheEntry<SeatDoc[]>>();

export function invalidateMoviesCache() {
  moviesCache = null;
}

export function invalidateCinemasCache() {
  cinemasCache = null;
}

export function invalidateScreensCache() {
  screensCache = null;
}

export function invalidateShowsCache() {
  showsCache = null;
}

export function invalidateAllCatalogCaches() {
  moviesCache = null;
  cinemasCache = null;
  screensCache = null;
  showsCache = null;
}

export async function listMovies(forceFresh = false): Promise<MovieDoc[]> {
  if (!forceFresh && moviesCache && moviesCache.expiresAt > Date.now()) {
    return moviesCache.value;
  }
  const db = getFirestoreDb();
  const snap = await db.collection(COLLECTIONS.movies).get();
  const movies = snap.docs
    .map((d) => d.data() as MovieDoc)
    .sort((a, b) => {
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return b.releaseDate.localeCompare(a.releaseDate);
    });
  moviesCache = { value: movies, expiresAt: Date.now() + CATALOG_TTL_MS };
  return movies;
}

export async function getMovieBySlug(slug: string): Promise<MovieDoc | null> {
  if (moviesCache && moviesCache.expiresAt > Date.now()) {
    const cached = moviesCache.value.find((m) => m.slug === slug);
    if (cached) return cached;
  }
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
  if (moviesCache && moviesCache.expiresAt > Date.now()) {
    const cached = moviesCache.value.find((m) => m.id === movieId);
    if (cached) return cached;
  }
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

export async function listCinemasMap(
  forceFresh = false
): Promise<Map<string, CinemaDoc>> {
  if (!forceFresh && cinemasCache && cinemasCache.expiresAt > Date.now()) {
    return cinemasCache.value;
  }
  const db = getFirestoreDb();
  const snap = await db.collection(COLLECTIONS.cinemas).get();
  const map = new Map<string, CinemaDoc>();
  for (const d of snap.docs) {
    const c = d.data() as CinemaDoc;
    map.set(c.id, c);
  }
  cinemasCache = { value: map, expiresAt: Date.now() + CATALOG_TTL_MS };
  return map;
}

export async function listScreensMap(
  forceFresh = false
): Promise<Map<string, ScreenDoc>> {
  if (!forceFresh && screensCache && screensCache.expiresAt > Date.now()) {
    return screensCache.value;
  }
  const db = getFirestoreDb();
  const snap = await db.collection(COLLECTIONS.screens).get();
  const map = new Map<string, ScreenDoc>();
  for (const d of snap.docs) {
    const s = d.data() as ScreenDoc;
    map.set(s.id, s);
  }
  screensCache = { value: map, expiresAt: Date.now() + CATALOG_TTL_MS };
  return map;
}

export async function listSeatsForScreen(screenId: string): Promise<SeatDoc[]> {
  const cached = seatsByScreenCache.get(screenId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }
  const db = getFirestoreDb();
  const snap = await db
    .collection(COLLECTIONS.seats)
    .where("screenId", "==", screenId)
    .get();
  const seats = snap.docs
    .map((d) => d.data() as SeatDoc)
    .sort((a, b) => {
      if (a.rowLabel !== b.rowLabel) return a.rowLabel.localeCompare(b.rowLabel);
      return a.seatNumber - b.seatNumber;
    });
  seatsByScreenCache.set(screenId, {
    value: seats,
    expiresAt: Date.now() + 5 * 60_000,
  });
  return seats;
}

export async function getShowById(showId: string): Promise<ShowDoc | null> {
  if (showsCache && showsCache.expiresAt > Date.now()) {
    const hit = showsCache.value.find((s) => s.id === showId);
    if (hit) return hit;
  }
  const db = getFirestoreDb();
  const doc = await db.collection(COLLECTIONS.shows).doc(showId).get();
  return doc.exists ? (doc.data() as ShowDoc) : null;
}

export async function listShowsForMovie(movieId: string): Promise<ShowDoc[]> {
  if (showsCache && showsCache.expiresAt > Date.now()) {
    return showsCache.value.filter((s) => s.movieId === movieId);
  }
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

export async function listAllShows(forceFresh = false): Promise<ShowDoc[]> {
  if (!forceFresh && showsCache && showsCache.expiresAt > Date.now()) {
    return showsCache.value;
  }
  const db = getFirestoreDb();
  const snap = await db.collection(COLLECTIONS.shows).get();
  const shows = snap.docs
    .map((d) => d.data() as ShowDoc)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  showsCache = { value: shows, expiresAt: Date.now() + SHOWS_TTL_MS };
  return shows;
}

export async function listUsersByRole(roles: UserRole[]): Promise<UserDoc[]> {
  const db = getFirestoreDb();
  const snap = await db.collection(COLLECTIONS.users).get();
  const roleSet = new Set(roles);
  return snap.docs
    .map((d) => d.data() as UserDoc)
    .filter((u) => roleSet.has(u.role))
    .sort((a, b) => a.name.localeCompare(b.name));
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
