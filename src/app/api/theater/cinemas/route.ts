import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { requireTheaterOwnerSession } from "@/lib/admin-auth";
import { generateAuditoriumSeats } from "@/lib/catalog-data";
import {
  getUserByEmail,
  getUserById,
  invalidateCinemasCache,
  invalidateScreensCache,
  type CinemaDoc,
  type ScreenDoc,
  type SeatDoc,
  type UserDoc,
} from "@/lib/db";
import { COLLECTIONS, getFirestoreDb } from "@/lib/firebase-admin";
import { theaterCreateCinemaSchema } from "@/lib/validation";

const ROW_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "J", "K"];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function POST(request: Request) {
  const guard = await requireTheaterOwnerSession();
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const parsed = theaterCreateCinemaSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          error: firstIssue
            ? `Invalid theater input (${firstIssue.path.join(".")}: ${firstIssue.message})`
            : "Invalid theater input",
          issues: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const db = getFirestoreDb();

    if (d.ownerMode === "existing_owner" && guard.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only administrators can assign theaters to existing owners." },
        { status: 403 }
      );
    }

    let createdOwner: { id: string; name: string; email: string } | null = null;
    let targetOwnerId: string | null = null;

    const actorUserId = guard.session.user?.id ?? null;
    if (d.ownerMode === "new_owner") {
      if (!d.newOwner) {
        return NextResponse.json(
          { error: "Please provide name, email, and password for the new owner." },
          { status: 400 }
        );
      }
      const normalizedEmail = d.newOwner.email.trim().toLowerCase();
      const existingUser = await getUserByEmail(normalizedEmail);
      if (existingUser) {
        return NextResponse.json(
          { error: "An account with that owner email already exists." },
          { status: 409 }
        );
      }
      targetOwnerId = `usr_${crypto.randomBytes(8).toString("hex")}`;
      createdOwner = {
        id: targetOwnerId,
        name: d.newOwner.name.trim(),
        email: normalizedEmail,
      };
    } else if (d.ownerMode === "existing_owner") {
      if (!d.existingOwnerId) {
        return NextResponse.json(
          { error: "Please select an existing owner account." },
          { status: 400 }
        );
      }
      const owner = await getUserById(d.existingOwnerId);
      if (!owner) {
        return NextResponse.json(
          { error: "Selected owner account was not found." },
          { status: 404 }
        );
      }
      targetOwnerId = owner.id;
    } else {
      targetOwnerId = actorUserId;
    }

    const cinemaId = `cin_${slugify(d.name) || "cinema"}_${crypto
      .randomBytes(3)
      .toString("hex")}`;
    const cinema: CinemaDoc = {
      id: cinemaId,
      slug: cinemaId,
      name: d.name.trim(),
      city: d.city.trim(),
      address: d.address.trim(),
    };

    const batch = db.batch();
    batch.set(db.collection(COLLECTIONS.cinemas).doc(cinemaId), cinema);

    let initialScreen: ScreenDoc | null = null;
    if (d.createInitialScreen) {
      const rows = ROW_LETTERS.slice(0, d.initialScreenRows);
      const midCol = Math.floor(d.initialScreenCols / 2);
      const generatedSeats = generateAuditoriumSeats({
        rows,
        cols: d.initialScreenCols,
        aisleAfterCols: [midCol],
        curvature: 0.8,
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
      initialScreen = {
        id: screenId,
        cinemaId,
        name: d.initialScreenName.trim(),
        format: d.initialScreenFormat.trim(),
        seatCount: generatedSeats.length,
        seatLayout: {
          rows,
          columns: d.initialScreenCols,
          aisleAfterCols: [midCol],
          curvature: 0.8,
          screenWidth: Math.max(13, d.initialScreenCols * 1.25),
          layoutStyle: "partner-custom",
        },
      };

      batch.set(db.collection(COLLECTIONS.screens).doc(screenId), initialScreen);
      for (const s of generatedSeats) {
        const seatDoc: SeatDoc = {
          id: `seat_${screenId}_${s.seatCode}`,
          screenId,
          ...s,
        };
        batch.set(db.collection(COLLECTIONS.seats).doc(seatDoc.id), seatDoc);
      }
    }

    if (d.ownerMode === "new_owner" && createdOwner && d.newOwner) {
      const nowIso = new Date().toISOString();
      const passwordHash = await bcrypt.hash(d.newOwner.password, 10);
      const newOwnerDoc: UserDoc = {
        id: createdOwner.id,
        name: createdOwner.name,
        email: createdOwner.email,
        passwordHash,
        role: "THEATER_OWNER",
        managedCinemaIds: [cinemaId],
        favoriteMoods: [],
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      batch.set(db.collection(COLLECTIONS.users).doc(createdOwner.id), newOwnerDoc);

      // Also grant the creating owner visibility if they are not ADMIN, so they can manage screens right away if needed
      if (guard.role !== "ADMIN" && actorUserId && actorUserId !== createdOwner.id) {
        batch.update(db.collection(COLLECTIONS.users).doc(actorUserId), {
          managedCinemaIds: FieldValue.arrayUnion(cinemaId),
          updatedAt: nowIso,
        });
      }
    } else if (targetOwnerId) {
      batch.update(db.collection(COLLECTIONS.users).doc(targetOwnerId), {
        managedCinemaIds: FieldValue.arrayUnion(cinemaId),
        updatedAt: new Date().toISOString(),
      });
    }

    await batch.commit();
    invalidateCinemasCache();
    if (initialScreen) invalidateScreensCache();

    return NextResponse.json(
      {
        cinema,
        initialScreen,
        createdOwner,
        assignedToSelf: d.ownerMode === "self",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/theater/cinemas error:", err);
    return NextResponse.json(
      { error: "Failed to create theater" },
      { status: 500 }
    );
  }
}
