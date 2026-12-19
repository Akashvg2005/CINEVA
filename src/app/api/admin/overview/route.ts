import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/admin-auth";
import {
  listAllShows,
  listCinemasMap,
  listMovies,
  listScreensMap,
  type BookingDoc,
} from "@/lib/db";
import { COLLECTIONS, getFirestoreDb } from "@/lib/firebase-admin";
import type { SeatHoldRecord } from "@/lib/seat-holds";

export async function GET() {
  const guard = await requireAdminSession();
  if (!guard.ok) return guard.response;

  try {
    const db = getFirestoreDb();
    const nowIso = new Date().toISOString();
    const cutoffIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    const [
      movies,
      screensMap,
      cinemasMap,
      allShows,
      bookingsSnap,
      holdsSnap,
      seatsSnap,
    ] = await Promise.all([
      listMovies(),
      listScreensMap(),
      listCinemasMap(),
      listAllShows(),
      db.collection(COLLECTIONS.bookings).where("status", "==", "CONFIRMED").get(),
      db.collection(COLLECTIONS.seatHolds).get(),
      db.collection(COLLECTIONS.seats).get(),
    ]);

    const moviesMap = new Map(movies.map((m) => [m.id, m]));
    const showsMap = new Map(allShows.map((s) => [s.id, s]));

    const seatCountByScreen = new Map<string, number>();
    for (const d of seatsSnap.docs) {
      const s = d.data() as { screenId: string };
      seatCountByScreen.set(s.screenId, (seatCountByScreen.get(s.screenId) ?? 0) + 1);
    }

    const confirmedBookings = bookingsSnap.docs.map((d) => d.data() as BookingDoc);
    const activeHoldsCount = holdsSnap.docs.filter(
      (d) => (d.data() as SeatHoldRecord).expiresAt > nowIso
    ).length;

    const confirmedSeatsByShow = new Map<string, number>();
    let confirmedSeatsCount = 0;
    let totalRevenueCents = 0;

    const revenueByMovieMap = new Map<
      string,
      {
        movieId: string;
        title: string;
        accentColor: string;
        revenueCents: number;
        tickets: number;
      }
    >();

    for (const b of confirmedBookings) {
      totalRevenueCents += b.totalAmountCents;
      const ticketCount = b.seats.length;
      confirmedSeatsCount += ticketCount;
      confirmedSeatsByShow.set(
        b.showId,
        (confirmedSeatsByShow.get(b.showId) ?? 0) + ticketCount
      );

      const show = showsMap.get(b.showId);
      const movie = show ? moviesMap.get(show.movieId) : undefined;
      if (movie) {
        const cur = revenueByMovieMap.get(movie.id) ?? {
          movieId: movie.id,
          title: movie.title,
          accentColor: movie.accentColor,
          revenueCents: 0,
          tickets: 0,
        };
        cur.revenueCents += b.totalAmountCents;
        cur.tickets += ticketCount;
        revenueByMovieMap.set(movie.id, cur);
      }
    }

    const revenueByMovie = Array.from(revenueByMovieMap.values()).sort(
      (a, b) => b.revenueCents - a.revenueCents
    );

    const screens = Array.from(screensMap.values()).map((sc) => ({
      ...sc,
      cinema: cinemasMap.get(sc.cinemaId)!,
      _count: { seats: seatCountByScreen.get(sc.id) ?? 0 },
    }));

    const shows = allShows
      .filter((s) => s.startTime >= cutoffIso)
      .slice(0, 300)
      .map((s) => {
        const movie = moviesMap.get(s.movieId);
        const screen = screensMap.get(s.screenId);
        const cinema = screen ? cinemasMap.get(screen.cinemaId) : undefined;
        return {
          ...s,
          movie: {
            id: movie?.id ?? s.movieId,
            title: movie?.title ?? "Unknown",
            accentColor: movie?.accentColor ?? "#E59A3C",
          },
          screen: {
            name: screen?.name ?? "Screen",
            cinema: { name: cinema?.name ?? "Cinema" },
          },
          _count: { bookingSeats: confirmedSeatsByShow.get(s.id) ?? 0 },
        };
      });

    return NextResponse.json({
      analytics: {
        totalRevenueCents,
        confirmedBookingsCount: confirmedBookings.length,
        confirmedSeatsCount,
        activeHoldsCount,
        revenueByMovie,
      },
      movies,
      screens,
      shows,
    });
  } catch (err) {
    console.error("GET /api/admin/overview error:", err);
    return NextResponse.json(
      { error: "Failed to load admin overview" },
      { status: 500 }
    );
  }
}
