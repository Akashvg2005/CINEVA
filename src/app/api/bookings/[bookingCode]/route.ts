import { NextResponse } from "next/server";
import QRCode from "qrcode";
import {
  getBookingByCode,
  getMovieById,
  getShowById,
  listCinemasMap,
  listScreensMap,
} from "@/lib/db";
import { COLLECTIONS, getFirestoreDb } from "@/lib/firebase-admin";

export async function GET(
  _request: Request,
  context: { params: Promise<{ bookingCode: string }> }
) {
  try {
    const { bookingCode } = await context.params;

    const booking = await getBookingByCode(bookingCode);
    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const show = await getShowById(booking.showId);
    if (!show) {
      return NextResponse.json({ error: "Show not found" }, { status: 404 });
    }

    const [movie, screensMap, cinemasMap, paymentsSnap] = await Promise.all([
      getMovieById(show.movieId),
      listScreensMap(),
      listCinemasMap(),
      getFirestoreDb()
        .collection(COLLECTIONS.payments)
        .where("bookingId", "==", booking.id)
        .get(),
    ]);

    const screen = screensMap.get(show.screenId);
    const cinema = screen ? cinemasMap.get(screen.cinemaId) : undefined;
    if (!movie || !screen || !cinema) {
      return NextResponse.json({ error: "Booking metadata missing" }, { status: 404 });
    }

    let qrDataUrl: string | null = null;
    if (booking.status === "CONFIRMED") {
      const payload =
        booking.qrPayload ||
        JSON.stringify({
          bookingCode: booking.bookingCode,
          showId: booking.showId,
          seats: booking.seats.map((s) => s.seatCode),
        });
      qrDataUrl = await QRCode.toDataURL(payload, {
        width: 320,
        margin: 2,
        color: {
          dark: "#09090D",
          light: "#FFFFFF",
        },
      });
    }

    const bookingResponse = {
      ...booking,
      show: {
        ...show,
        movie,
        screen: { ...screen, cinema },
      },
      bookingSeats: booking.seats
        .slice()
        .sort((a, b) => a.seatCode.localeCompare(b.seatCode))
        .map((s) => ({
          id: s.id,
          priceCents: s.priceCents,
          seat: { seatCode: s.seatCode, tier: s.tier },
        })),
      payments: paymentsSnap.docs.map((d) => d.data()),
    };

    return NextResponse.json({ booking: bookingResponse, qrDataUrl });
  } catch (err) {
    console.error("GET /api/bookings/[bookingCode] error:", err);
    return NextResponse.json(
      { error: "Failed to load booking" },
      { status: 500 }
    );
  }
}
