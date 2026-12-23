import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireTheaterOwnerSession } from "@/lib/admin-auth";
import {
  getMovieById,
  getShowById,
  invalidateShowsCache,
  listScreensMap,
  type ShowDoc,
} from "@/lib/db";
import { COLLECTIONS, getFirestoreDb } from "@/lib/firebase-admin";
import {
  adminCreateShowSchema,
  theaterUpdateShowSchema,
} from "@/lib/validation";

async function canManageScreen(
  screenId: string,
  role: string,
  managedCinemaIds: string[]
) {
  if (role === "ADMIN") return true;
  const screensMap = await listScreensMap();
  const screen = screensMap.get(screenId);
  return Boolean(screen && managedCinemaIds.includes(screen.cinemaId));
}

export async function POST(request: Request) {
  const guard = await requireTheaterOwnerSession();
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const parsed = adminCreateShowSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          error: firstIssue
            ? `Invalid screening input (${firstIssue.path.join(".")}: ${firstIssue.message})`
            : "Invalid screening input",
          issues: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const [movie, screensMap] = await Promise.all([
      getMovieById(parsed.data.movieId),
      listScreensMap(),
    ]);
    if (!movie) {
      return NextResponse.json(
        { error: "Selected movie was not found." },
        { status: 404 }
      );
    }
    const screen = screensMap.get(parsed.data.screenId);
    if (!screen) {
      return NextResponse.json(
        { error: "Selected auditorium screen was not found." },
        { status: 404 }
      );
    }

    if (
      guard.role !== "ADMIN" &&
      !guard.managedCinemaIds.includes(screen.cinemaId)
    ) {
      return NextResponse.json(
        { error: "You do not manage the selected screen." },
        { status: 403 }
      );
    }

    const id = `shw_${crypto.randomBytes(8).toString("hex")}`;
    const show: ShowDoc = {
      id,
      movieId: parsed.data.movieId,
      screenId: parsed.data.screenId,
      startTime: new Date(parsed.data.startTime).toISOString(),
      format: parsed.data.format.trim(),
      language: parsed.data.language.trim(),
      priceTiers: parsed.data.priceTiers,
    };

    const db = getFirestoreDb();
    await db.collection(COLLECTIONS.shows).doc(id).set(show);
    invalidateShowsCache();
    revalidatePath(`/movies/${movie.slug}`);

    return NextResponse.json({ show }, { status: 201 });
  } catch (err) {
    console.error("POST /api/theater/shows error:", err);
    return NextResponse.json(
      { error: "Failed to schedule screening" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const guard = await requireTheaterOwnerSession();
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const parsed = theaterUpdateShowSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid update input", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const existing = await getShowById(parsed.data.showId);
    if (!existing) {
      return NextResponse.json({ error: "Showtime not found" }, { status: 404 });
    }

    const allowed = await canManageScreen(
      existing.screenId,
      guard.role,
      guard.managedCinemaIds
    );
    if (!allowed) {
      return NextResponse.json(
        { error: "You do not manage this screening." },
        { status: 403 }
      );
    }

    const updates: Partial<ShowDoc> = {};
    if (parsed.data.startTime) {
      updates.startTime = new Date(parsed.data.startTime).toISOString();
    }
    if (parsed.data.format) updates.format = parsed.data.format;
    if (parsed.data.language) updates.language = parsed.data.language;
    if (parsed.data.priceTiers) updates.priceTiers = parsed.data.priceTiers;

    const db = getFirestoreDb();
    const ref = db.collection(COLLECTIONS.shows).doc(existing.id);
    await ref.update(updates);
    invalidateShowsCache();
    const updated = (await ref.get()).data();

    return NextResponse.json({ show: updated });
  } catch (err) {
    console.error("PATCH /api/theater/shows error:", err);
    return NextResponse.json(
      { error: "Failed to update screening" },
      { status: 500 }
    );
  }
}

const deleteShowSchema = z.object({ showId: z.string().min(1) });

export async function DELETE(request: Request) {
  const guard = await requireTheaterOwnerSession();
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const parsed = deleteShowSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid showId" }, { status: 400 });
    }

    const existing = await getShowById(parsed.data.showId);
    if (!existing) {
      return NextResponse.json({ error: "Showtime not found" }, { status: 404 });
    }

    const allowed = await canManageScreen(
      existing.screenId,
      guard.role,
      guard.managedCinemaIds
    );
    if (!allowed) {
      return NextResponse.json(
        { error: "You do not manage this screening." },
        { status: 403 }
      );
    }

    const db = getFirestoreDb();
    const locksSnap = await db
      .collection(COLLECTIONS.confirmedSeatLocks)
      .where("showId", "==", existing.id)
      .limit(1)
      .get();

    if (!locksSnap.empty) {
      return NextResponse.json(
        { error: "Cannot delete a screening with confirmed ticket bookings." },
        { status: 409 }
      );
    }

    await db.collection(COLLECTIONS.shows).doc(existing.id).delete();
    invalidateShowsCache();
    return NextResponse.json({ deleted: true, showId: existing.id });
  } catch (err) {
    console.error("DELETE /api/theater/shows error:", err);
    return NextResponse.json(
      { error: "Failed to delete screening" },
      { status: 500 }
    );
  }
}
