import { NextResponse } from "next/server";
import {
  getMovieBySlug,
  listCinemasMap,
  listScreensMap,
  listShowsForMovie,
} from "@/lib/db";
import { showFilterSchema } from "@/lib/validation";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const { searchParams } = new URL(request.url);
    const parsed = showFilterSchema.safeParse({
      date: searchParams.get("date") ?? undefined,
      format: searchParams.get("format") ?? undefined,
      language: searchParams.get("language") ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid filter parameters", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const movie = await getMovieBySlug(slug);
    if (!movie) {
      return NextResponse.json({ error: "Movie not found" }, { status: 404 });
    }

    const cutoffIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const [rawShows, screensMap, cinemasMap] = await Promise.all([
      listShowsForMovie(movie.id),
      listScreensMap(),
      listCinemasMap(),
    ]);

    const allShows = rawShows
      .filter((s) => s.startTime >= cutoffIso)
      .map((s) => {
        const screen = screensMap.get(s.screenId)!;
        const cinema = cinemasMap.get(screen.cinemaId)!;
        return {
          ...s,
          screen: { ...screen, cinema },
        };
      });

    const dates = Array.from(
      new Set(allShows.map((s) => s.startTime.slice(0, 10)))
    );
    const formats = Array.from(new Set(allShows.map((s) => s.format)));
    const languages = Array.from(new Set(allShows.map((s) => s.language)));

    const filteredShows = allShows.filter((s) => {
      if (parsed.data.date && s.startTime.slice(0, 10) !== parsed.data.date) {
        return false;
      }
      if (parsed.data.format && s.format !== parsed.data.format) {
        return false;
      }
      if (parsed.data.language && s.language !== parsed.data.language) {
        return false;
      }
      return true;
    });

    return NextResponse.json({
      movie,
      shows: filteredShows,
      filters: { dates, formats, languages },
    });
  } catch (err) {
    console.error("GET /api/movies/[slug] error:", err);
    return NextResponse.json({ error: "Failed to load movie" }, { status: 500 });
  }
}
