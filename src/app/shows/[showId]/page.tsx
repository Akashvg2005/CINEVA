import { notFound } from "next/navigation";
import {
  getMovieById,
  getShowById,
  listCinemasMap,
  listScreensMap,
  listSeatsForScreen,
} from "@/lib/db";
import { seatHoldService } from "@/lib/seat-holds";
import { SeatMapClient } from "@/components/SeatMapClient";
import type { SeatDTO } from "@/components/Auditorium3D";

export const dynamic = "force-dynamic";

export default async function ShowSeatMapPage({
  params,
}: {
  params: Promise<{ showId: string }>;
}) {
  const { showId } = await params;

  const show = await getShowById(showId);
  if (!show) {
    notFound();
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
    notFound();
  }

  const bookedSet = new Set(availability.bookedSeatIds);
  const heldMap = new Map(availability.heldSeats.map((h) => [h.seatId, h]));
  const priceTiers = show.priceTiers;

  const initialSeats: SeatDTO[] = screenSeats.map((seat) => {
    const hold = heldMap.get(seat.id);
    return {
      ...seat,
      priceCents: priceTiers[seat.tier] ?? 1500,
      status: bookedSet.has(seat.id)
        ? "BOOKED"
        : hold
          ? "HELD"
          : "AVAILABLE",
      holdExpiresAt: hold ? hold.expiresAt.toISOString() : null,
    };
  });

  return (
    <SeatMapClient
      initialShow={{
        id: show.id,
        startTime: show.startTime,
        format: show.format,
        language: show.language,
        movie: {
          slug: movie.slug,
          title: movie.title,
          posterUrl: movie.posterUrl,
          accentColor: movie.accentColor,
          secondaryColor: movie.secondaryColor,
          durationMinutes: movie.durationMinutes,
          rating: movie.rating,
        },
        cinema,
        screen: {
          id: screen.id,
          name: screen.name,
          format: screen.format,
          seatLayout: screen.seatLayout,
        },
      }}
      initialSeats={initialSeats}
    />
  );
}
