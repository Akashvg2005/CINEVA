import { NextResponse } from "next/server";
import { getShowById, listScreensMap, listSeatsForScreen } from "@/lib/db";
import { seatHoldService } from "@/lib/seat-holds";
import { suggestSeats, type SuggestableSeat } from "@/lib/seat-suggestions";
import { suggestSeatsSchema } from "@/lib/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ showId: string }> }
) {
  try {
    const { showId } = await context.params;
    const body = await request.json();
    const parsed = suggestSeatsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid suggestion parameters", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const show = await getShowById(showId);
    if (!show) {
      return NextResponse.json({ error: "Showtime not found" }, { status: 404 });
    }

    const [screensMap, screenSeats, availability] = await Promise.all([
      listScreensMap(),
      listSeatsForScreen(show.screenId),
      seatHoldService.getActiveAvailability(showId),
    ]);

    const screen = screensMap.get(show.screenId);
    if (!screen) {
      return NextResponse.json({ error: "Screen not found" }, { status: 404 });
    }

    const bookedSet = new Set(availability.bookedSeatIds);
    const heldMap = new Map(availability.heldSeats.map((h) => [h.seatId, h]));
    const priceTiers = show.priceTiers;
    const holderToken = parsed.data.holderToken ?? "";

    const seats: SuggestableSeat[] = screenSeats.map((seat) => {
      const hold = heldMap.get(seat.id);
      let status: SuggestableSeat["status"] = "AVAILABLE";
      if (bookedSet.has(seat.id)) status = "BOOKED";
      else if (hold) status = hold.holderToken === holderToken ? "HELD_BY_YOU" : "HELD";
      return {
        id: seat.id,
        rowLabel: seat.rowLabel,
        seatNumber: seat.seatNumber,
        seatCode: seat.seatCode,
        tier: seat.tier,
        posX: seat.posX,
        posY: seat.posY,
        posZ: seat.posZ,
        isAisle: seat.isAisle,
        isCouple: seat.isCouple,
        priceCents: priceTiers[seat.tier] ?? 1500,
        status,
      };
    });

    const suggestions = suggestSeats({
      seats,
      aisleAfterCols: screen.seatLayout.aisleAfterCols ?? [],
      count: parsed.data.count,
      preference: parsed.data.preference,
      limit: 3,
    });

    return NextResponse.json({ suggestions });
  } catch (err) {
    console.error("POST /api/shows/[showId]/suggest-seats error:", err);
    return NextResponse.json(
      { error: "Failed to suggest seats" },
      { status: 500 }
    );
  }
}
