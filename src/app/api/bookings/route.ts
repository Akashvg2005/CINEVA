import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  listAllShows,
  listBookingsForUser,
  listCinemasMap,
  listMovies,
  listScreensMap,
} from "@/lib/db";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ bookings: [] });
    }

    const [rawBookings, showsList, moviesList, screensMap, cinemasMap] =
      await Promise.all([
        listBookingsForUser(session.user.id),
        listAllShows(),
        listMovies(),
        listScreensMap(),
        listCinemasMap(),
      ]);

    const showsMap = new Map(showsList.map((s) => [s.id, s]));
    const moviesMap = new Map(moviesList.map((m) => [m.id, m]));

    const bookings = rawBookings
      .map((b) => {
        const show = showsMap.get(b.showId);
        const movie = show ? moviesMap.get(show.movieId) : undefined;
        const screen = show ? screensMap.get(show.screenId) : undefined;
        const cinema = screen ? cinemasMap.get(screen.cinemaId) : undefined;
        if (!show || !movie || !screen || !cinema) return null;
        return {
          ...b,
          show: {
            ...show,
            movie,
            screen: { ...screen, cinema },
          },
          bookingSeats: b.seats.map((s) => ({
            ...s,
            seat: { seatCode: s.seatCode, tier: s.tier },
          })),
        };
      })
      .filter(Boolean);

    return NextResponse.json({ bookings });
  } catch (err) {
    console.error("GET /api/bookings error:", err);
    return NextResponse.json(
      { error: "Failed to load bookings" },
      { status: 500 }
    );
  }
}
