import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getMovieBySlug, listReviewsForMovie, type ReviewDoc } from "@/lib/db";
import { COLLECTIONS, getFirestoreDb } from "@/lib/firebase-admin";
import { buildSpoilerFreeSummary } from "@/lib/review-summary";
import { createReviewSchema } from "@/lib/validation";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const movie = await getMovieBySlug(slug);
    if (!movie) {
      return NextResponse.json({ error: "Movie not found" }, { status: 404 });
    }

    const reviews = await listReviewsForMovie(movie.id);
    const summary =
      movie.spoilerFreeSummary ||
      (await buildSpoilerFreeSummary({
        movieTitle: movie.title,
        director: movie.director,
        genres: movie.genres,
        moodTags: movie.moodTags,
        reviews,
      }));

    return NextResponse.json({
      spoilerFreeSummary: summary,
      reviews,
    });
  } catch (err) {
    console.error("GET /api/movies/[slug]/reviews error:", err);
    return NextResponse.json(
      { error: "Failed to load reviews" },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const body = await request.json();
    const parsed = createReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid review input", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const movie = await getMovieBySlug(slug);
    if (!movie) {
      return NextResponse.json({ error: "Movie not found" }, { status: 404 });
    }

    const session = await auth();
    const id = `rev_${crypto.randomBytes(8).toString("hex")}`;
    const review: ReviewDoc = {
      id,
      movieId: movie.id,
      userId: session?.user?.id ?? null,
      authorName: parsed.data.authorName,
      rating: parsed.data.rating,
      content: parsed.data.content,
      hasSpoilers: parsed.data.hasSpoilers,
      createdAt: new Date().toISOString(),
    };

    const db = getFirestoreDb();
    await db.collection(COLLECTIONS.reviews).doc(id).set(review);

    const allReviews = await listReviewsForMovie(movie.id);
    const newSummary = await buildSpoilerFreeSummary({
      movieTitle: movie.title,
      director: movie.director,
      genres: movie.genres,
      moodTags: movie.moodTags,
      reviews: allReviews,
    });

    await db.collection(COLLECTIONS.movies).doc(movie.id).update({
      spoilerFreeSummary: newSummary,
      updatedAt: new Date().toISOString(),
    });

    return NextResponse.json(
      { review, spoilerFreeSummary: newSummary },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/movies/[slug]/reviews error:", err);
    return NextResponse.json(
      { error: "Failed to submit review" },
      { status: 500 }
    );
  }
}
