import crypto from "node:crypto";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { generateAuditoriumSeats } from "@/lib/catalog-data";
import {
  getUserByEmail,
  invalidateCinemasCache,
  invalidateScreensCache,
  type CinemaDoc,
  type ScreenDoc,
  type SeatDoc,
  type UserDoc,
} from "@/lib/db";
import { COLLECTIONS, getFirestoreDb } from "@/lib/firebase-admin";
import { registerSchema } from "@/lib/validation";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid registration input", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await getUserByEmail(email);
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const isOwner = parsed.data.accountType === "THEATER_OWNER";
    if (isOwner && (!parsed.data.theaterName || !parsed.data.theaterCity)) {
      return NextResponse.json(
        { error: "Theater name and city are required for Theater Owner accounts." },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const id = `usr_${crypto.randomBytes(8).toString("hex")}`;
    const nowIso = new Date().toISOString();
    const db = getFirestoreDb();

    const managedCinemaIds: string[] = [];

    if (isOwner && parsed.data.theaterName && parsed.data.theaterCity) {
      const cinemaId = `cin_${slugify(parsed.data.theaterName)}_${crypto
        .randomBytes(3)
        .toString("hex")}`;
      const cinema: CinemaDoc = {
        id: cinemaId,
        slug: cinemaId,
        name: parsed.data.theaterName.trim(),
        city: parsed.data.theaterCity.trim(),
        address:
          parsed.data.theaterAddress?.trim() ||
          `${parsed.data.theaterCity.trim()} Downtown`,
      };

      const screenId = `scr_${crypto.randomBytes(6).toString("hex")}`;
      const rows = ["A", "B", "C", "D", "E", "F"];
      const cols = 10;
      const generatedSeats = generateAuditoriumSeats({
        rows,
        cols,
        aisleAfterCols: [5],
        curvature: 0.7,
        rowSpacing: 1.45,
        colSpacing: 1.1,
        coupleRows: ["F"],
        tierByRow: (rowIdx) =>
          rowIdx === 5 ? "VIP" : rowIdx >= 3 ? "PREMIUM" : "STANDARD",
      });

      const screen: ScreenDoc = {
        id: screenId,
        cinemaId,
        name: "Main House 4K",
        format: "2D",
        seatCount: generatedSeats.length,
        seatLayout: {
          rows,
          columns: cols,
          aisleAfterCols: [5],
          curvature: 0.7,
          screenWidth: 15,
          layoutStyle: "partner-standard",
        },
      };

      const batch = db.batch();
      batch.set(db.collection(COLLECTIONS.cinemas).doc(cinemaId), cinema);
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
      invalidateCinemasCache();
      invalidateScreensCache();
      managedCinemaIds.push(cinemaId);
    }

    const userDoc: UserDoc = {
      id,
      name: parsed.data.name,
      email,
      passwordHash,
      role: isOwner ? "THEATER_OWNER" : "USER",
      managedCinemaIds,
      favoriteMoods: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await db.collection(COLLECTIONS.users).doc(id).set(userDoc);

    return NextResponse.json(
      {
        user: {
          id,
          name: userDoc.name,
          email: userDoc.email,
          role: userDoc.role,
          managedCinemaIds: userDoc.managedCinemaIds,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Registration failed" }, { status: 500 });
  }
}
