import { NextResponse } from "next/server";
import { requireTheaterOwnerSession } from "@/lib/admin-auth";
import {
  getScreenSeatCapacity,
  listAllShows,
  listCinemasMap,
  listMovies,
  listScreensMap,
  listUsersByRole,
  type BookingDoc,
} from "@/lib/db";
import { COLLECTIONS, getFirestoreDb } from "@/lib/firebase-admin";

export async function GET() {
  const guard = await requireTheaterOwnerSession();
  if (!guard.ok) return guard.response;

  try {
    const db = getFirestoreDb();
    const [movies, cinemasMap, screensMap, allShows, bookingsSnap, owners] =
      await Promise.all([
        listMovies(),
        listCinemasMap(),
        listScreensMap(),
        listAllShows(),
        db
          .collection(COLLECTIONS.bookings)
          .where("status", "==", "CONFIRMED")
          .get(),
        guard.role === "ADMIN"
          ? listUsersByRole(["THEATER_OWNER", "ADMIN"])
          : Promise.resolve([]),
      ]);

    const allowedCinemaIds =
      guard.role === "ADMIN"
        ? Array.from(cinemasMap.keys())
        : guard.managedCinemaIds;

    const allowedSet = new Set(allowedCinemaIds);
    const cinemas = Array.from(cinemasMap.values()).filter((c) =>
      allowedSet.has(c.id)
    );

    const screens = Array.from(screensMap.values())
      .filter((sc) => allowedSet.has(sc.cinemaId))
      .map((sc) => ({
        ...sc,
        cinema: cinemasMap.get(sc.cinemaId)!,
        seatCount: getScreenSeatCapacity(sc),
      }));

    const screenIdsSet = new Set(screens.map((s) => s.id));
    const moviesMap = new Map(movies.map((m) => [m.id, m]));
    const showsMap = new Map(allShows.map((s) => [s.id, s]));

    const ticketsByShow = new Map<string, number>();
    let totalRevenueCents = 0;
    let totalTicketsSold = 0;

    for (const doc of bookingsSnap.docs) {
      const b = doc.data() as BookingDoc;
      const show = showsMap.get(b.showId);
      if (!show || !screenIdsSet.has(show.screenId)) continue;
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
          movieSlug: movie?.slug ?? "",
          accentColor: movie?.accentColor ?? "#E59A3C",
          screenName: screen?.name ?? "Screen",
          cinemaName: cinema?.name ?? "Cinema",
          soldSeats: ticketsByShow.get(s.id) ?? 0,
        };
      });

    return NextResponse.json({
      role: guard.role,
      cinemas,
      screens,
      movies: movies.map((m) => ({
        id: m.id,
        slug: m.slug,
        title: m.title,
        director: m.director,
        genres: m.genres,
        durationMinutes: m.durationMinutes,
        rating: m.rating,
        accentColor: m.accentColor,
        posterUrl: m.posterUrl,
        trailerUrl: m.trailerUrl,
        imdbUrl: m.imdbUrl ?? null,
        imdbScore: m.imdbScore,
        featured: m.featured,
      })),
      shows,
      owners: owners.map((o) => ({
        id: o.id,
        name: o.name,
        email: o.email,
        role: o.role,
        managedCinemaIds: o.managedCinemaIds ?? [],
      })),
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
