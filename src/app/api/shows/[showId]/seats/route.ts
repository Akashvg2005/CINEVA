import { NextResponse } from "next/server";
import {
  getMovieById,
  getShowById,
  listCinemasMap,
  listScreensMap,
  listSeatsForScreen,
} from "@/lib/db";
import { seatHoldService } from "@/lib/seat-holds";

export async function GET(
  request: Request,
  context: { params: Promise<{ showId: string }> }
) {
  try {
    const { showId } = await context.params;
    const { searchParams } = new URL(request.url);
    const holderToken = searchParams.get("holderToken") ?? "";

    const show = await getShowById(showId);
    if (!show) {
      return NextResponse.json({ error: "Showtime not found" }, { status: 404 });
    }

    const [movie, screensMap, cinemasMap, screenSeats, availability] =
      await Promise.all([
        getMovieById(show.movieId),
        listScreensMap(),
        listCinemasMap(),
        listSeatsForScreen(show.screenId),
        seatHoldService.getActiveAvailability(showId),
      ]);

    const screen = screensMap.get(show.screenId);
    const cinema = screen ? cinemasMap.get(screen.cinemaId) : undefined;
    if (!movie || !screen || !cinema) {
      return NextResponse.json({ error: "Showtime metadata missing" }, { status: 404 });
    }

    const bookedSet = new Set(availability.bookedSeatIds);
    const heldMap = new Map(availability.heldSeats.map((h) => [h.seatId, h]));

    const priceTiers = show.priceTiers;
    let myHoldExpiresAt: string | null = null;

    const seats = screenSeats.map((seat) => {
      const hold = heldMap.get(seat.id);
      let status: "AVAILABLE" | "BOOKED" | "HELD" | "HELD_BY_YOU" = "AVAILABLE";
      let holdExpiresAt: string | null = null;

      if (bookedSet.has(seat.id)) {
        status = "BOOKED";
      } else if (hold) {
        holdExpiresAt = hold.expiresAt.toISOString();
        if (holderToken && hold.holderToken === holderToken) {
          status = "HELD_BY_YOU";
          if (!myHoldExpiresAt || holdExpiresAt < myHoldExpiresAt) {
            myHoldExpiresAt = holdExpiresAt;
          }
        } else {
          status = "HELD";
        }
      }

      return {
        ...seat,
        priceCents: priceTiers[seat.tier] ?? 1500,
        status,
        holdExpiresAt,
      };
    });

    return NextResponse.json({
      show: {
        id: show.id,
        startTime: show.startTime,
        format: show.format,
        language: show.language,
        priceTiers: show.priceTiers,
        movie,
        cinema,
        screen: {
          id: screen.id,
          name: screen.name,
          format: screen.format,
          seatLayout: screen.seatLayout,
        },
      },
      seats,
      myHoldExpiresAt,
      serverNow: new Date().toISOString(),
    });
  } catch (err) {
    console.error("GET /api/shows/[showId]/seats error:", err);
    return NextResponse.json({ error: "Failed to load seats" }, { status: 500 });
  }
}
