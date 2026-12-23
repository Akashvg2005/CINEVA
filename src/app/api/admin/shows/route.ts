import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/admin-auth";
import {
  getMovieById,
  invalidateShowsCache,
  listCinemasMap,
  listScreensMap,
  type ShowDoc,
} from "@/lib/db";
import { COLLECTIONS, getFirestoreDb } from "@/lib/firebase-admin";
import {
  adminCreateShowSchema,
  adminUpdateShowPricingSchema,
} from "@/lib/validation";

export async function POST(request: Request) {
  const guard = await requireAdminSession();
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const parsed = adminCreateShowSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          error: firstIssue
            ? `Invalid show input (${firstIssue.path.join(".")}: ${firstIssue.message})`
            : "Invalid show input",
          issues: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const [movie, screensMap, cinemasMap] = await Promise.all([
      getMovieById(parsed.data.movieId),
      listScreensMap(),
      listCinemasMap(),
    ]);
    if (!movie) {
      return NextResponse.json({ error: "Movie not found" }, { status: 404 });
    }
    const screen = screensMap.get(parsed.data.screenId);
    if (!screen) {
      return NextResponse.json(
        { error: "Auditorium screen not found" },
        { status: 404 }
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

    const cinema = cinemasMap.get(screen.cinemaId);

    return NextResponse.json(
      {
        show: {
          ...show,
          movie: {
            id: movie?.id ?? show.movieId,
            title: movie?.title ?? "Movie",
            accentColor: movie?.accentColor ?? "#E59A3C",
          },
          screen: { ...screen, cinema },
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/admin/shows error:", err);
    return NextResponse.json(
      { error: "Failed to create showtime" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const guard = await requireAdminSession();
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const parsed = adminUpdateShowPricingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid pricing input", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = getFirestoreDb();
    const ref = db.collection(COLLECTIONS.shows).doc(parsed.data.showId);
    await ref.update({ priceTiers: parsed.data.priceTiers });
    invalidateShowsCache();
    const updated = (await ref.get()).data();

    return NextResponse.json({ show: updated });
  } catch (err) {
    console.error("PATCH /api/admin/shows error:", err);
    return NextResponse.json(
      { error: "Failed to update showtime pricing" },
      { status: 500 }
    );
  }
}
