import { NextResponse } from "next/server";
import { requireTheaterOwnerSession } from "@/lib/admin-auth";
import {
  listAllShows,
  listCinemasMap,
  listMovies,
  listScreensMap,
  type BookingDoc,
} from "@/lib/db";
import { COLLECTIONS, getFirestoreDb } from "@/lib/firebase-admin";

export async function GET() {
  const guard = await requireTheaterOwnerSession();
  if (!guard.ok) return guard.response;

  try {
    const db = getFirestoreDb();
    const [movies, cinemasMap, screensMap, allShows, bookingsSnap, seatsSnap] =
      await Promise.all([
        listMovies(),
        listCinemasMap(),
        listScreensMap(),
        listAllShows(),
        db.collection(COLLECTIONS.bookings).where("status", "==", "CONFIRMED").get(),
        db.collection(COLLECTIONS.seats).get(),
      ]);

    const allowedCinemaIds =
      guard.role === "ADMIN"
        ? Array.from(cinemasMap.keys())
        : guard.managedCinemaIds;

    const allowedSet = new Set(allowedCinemaIds);
    const cinemas = Array.from(cinemasMap.values()).filter((c) =>
      allowedSet.has(c.id)
    );

    const seatCountByScreen = new Map<string, number>();
    for (const d of seatsSnap.docs) {
      const s = d.data() as { screenId: string };
      seatCountByScreen.set(
        s.screenId,
        (seatCountByScreen.get(s.screenId) ?? 0) + 1
      );
    }

    const screens = Array.from(screensMap.values())
      .filter((sc) => allowedSet.has(sc.cinemaId))
      .map((sc) => ({
        ...sc,
        cinema: cinemasMap.get(sc.cinemaId)!,
        seatCount: seatCountByScreen.get(sc.id) ?? 0,
      }));

    const screenIdsSet = new Set(screens.map((s) => s.id));
    const moviesMap = new Map(movies.map((m) => [m.id, m]));

    const confirmedBookings = bookingsSnap.docs
      .map((d) => d.data() as BookingDoc)
      .filter((b) => {
        const show = allShows.find((s) => s.id === b.showId);
        return show && screenIdsSet.has(show.screenId);
      });

    const ticketsByShow = new Map<string, number>();
    let totalRevenueCents = 0;
    let totalTicketsSold = 0;
    for (const b of confirmedBookings) {
      totalRevenueCents += b.totalAmountCents;
      totalTicketsSold += b.seats.length;
      ticketsByShow.set(
        b.showId,
        (ticketsByShow.get(b.showId) ?? 0) + b.seats.length
      );
    }

    const shows = allShows
      .filter((s) => screenIdsSet.has(s.screenId))
      .map((s) => {
        const movie = moviesMap.get(s.movieId);
        const screen = screensMap.get(s.screenId);
        const cinema = screen ? cinemasMap.get(screen.cinemaId) : undefined;
        return {
          ...s,
          movieTitle: movie?.title ?? "Unknown",
          accentColor: movie?.accentColor ?? "#E59A3C",
          screenName: screen?.name ?? "Screen",
          cinemaName: cinema?.name ?? "Cinema",
          soldSeats: ticketsByShow.get(s.id) ?? 0,
        };
      });

    return NextResponse.json({
      cinemas,
      screens,
      movies: movies.map((m) => ({
        id: m.id,
        title: m.title,
        durationMinutes: m.durationMinutes,
        rating: m.rating,
        accentColor: m.accentColor,
      })),
      shows,
      stats: {
        totalRevenueCents,
        totalTicketsSold,
        totalShows: shows.length,
        totalScreens: screens.length,
      },
    });
  } catch (err) {
    console.error("GET /api/theater/overview error:", err);
    return NextResponse.json(
      { error: "Failed to load theater portal" },
      { status: 500 }
    );
  }
}
