import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireTheaterOwnerSession } from "@/lib/admin-auth";
import { generateAuditoriumSeats } from "@/lib/catalog-data";
import {
  invalidateScreensCache,
  type ScreenDoc,
  type SeatDoc,
} from "@/lib/db";
import { COLLECTIONS, getFirestoreDb } from "@/lib/firebase-admin";
import { theaterCreateScreenSchema } from "@/lib/validation";

const ROW_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "J", "K"];

export async function POST(request: Request) {
  const guard = await requireTheaterOwnerSession();
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const parsed = theaterCreateScreenSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid screen input", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { cinemaId, name, format, rowsCount, colsCount } = parsed.data;
    if (guard.role !== "ADMIN" && !guard.managedCinemaIds.includes(cinemaId)) {
      return NextResponse.json(
        { error: "You do not manage this cinema." },
        { status: 403 }
      );
    }

    const rows = ROW_LETTERS.slice(0, rowsCount);
    const midCol = Math.floor(colsCount / 2);
    const generatedSeats = generateAuditoriumSeats({
      rows,
      cols: colsCount,
      aisleAfterCols: [midCol],
      curvature: 0.85,
      rowSpacing: 1.45,
      colSpacing: 1.08,
      coupleRows: [rows[rows.length - 1]],
      tierByRow: (rowIdx) =>
        rowIdx >= rows.length - 2
          ? "VIP"
          : rowIdx >= Math.floor(rows.length / 2)
            ? "PREMIUM"
            : "STANDARD",
    });

    const screenId = `scr_${crypto.randomBytes(6).toString("hex")}`;
    const screen: ScreenDoc = {
      id: screenId,
      cinemaId,
      name,
      format,
      seatCount: generatedSeats.length,
      seatLayout: {
        rows,
        columns: colsCount,
        aisleAfterCols: [midCol],
        curvature: 0.85,
        screenWidth: Math.max(13, colsCount * 1.25),
        layoutStyle: "partner-custom",
      },
    };

    const db = getFirestoreDb();
    const batch = db.batch();
    batch.set(db.collection(COLLECTIONS.screens).doc(screenId), screen);
    for (const s of generatedSeats) {
      const seatDoc: SeatDoc = {
        id: `seat_${screenId}_${s.seatCode}`,
        screenId,
        ...s,
      };
      batch.set(db.collection(COLLECTIONS.seats).doc(seatDoc.id), seatDoc);
    }
    await batch.commit();
    invalidateScreensCache();

    return NextResponse.json(
      { screen, seatCount: generatedSeats.length },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/theater/screens error:", err);
    return NextResponse.json(
      { error: "Failed to add screen" },
      { status: 500 }
    );
  }
}
