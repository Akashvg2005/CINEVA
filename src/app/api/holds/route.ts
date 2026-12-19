import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  seatHoldService,
  SeatConflictError,
  SeatValidationError,
} from "@/lib/seat-holds";
import { createHoldSchema, releaseHoldSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createHoldSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid seat hold request", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const session = await auth();
    const holderToken =
      parsed.data.holderToken ?? crypto.randomBytes(16).toString("hex");

    const hold = await seatHoldService.acquireHolds({
      showId: parsed.data.showId,
      seatIds: parsed.data.seatIds,
      holderToken,
      userId: session?.user?.id ?? null,
    });

    return NextResponse.json({
      hold: {
        ...hold,
        expiresAt: hold.expiresAt.toISOString(),
      },
    });
  } catch (err) {
    if (err instanceof SeatConflictError) {
      return NextResponse.json(
        {
          error: err.message,
          conflictingSeatIds: err.conflictingSeatIds,
          conflictingSeatCodes: err.conflictingSeatCodes,
        },
        { status: 409 }
      );
    }
    if (err instanceof SeatValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("POST /api/holds error:", err);
    return NextResponse.json({ error: "Failed to hold seats" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const parsed = releaseHoldSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid release request", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const releasedCount = await seatHoldService.releaseHolds({
      showId: parsed.data.showId,
      seatIds: parsed.data.seatIds,
      holderToken: parsed.data.holderToken,
    });

    return NextResponse.json({ releasedCount });
  } catch (err) {
    console.error("DELETE /api/holds error:", err);
    return NextResponse.json({ error: "Failed to release holds" }, { status: 500 });
  }
}
