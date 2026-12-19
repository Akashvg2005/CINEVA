import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, Film, Star } from "lucide-react";
import {
  getMovieBySlug,
  listCinemasMap,
  listReviewsForMovie,
  listScreensMap,
  listUpcomingShowsForMovie,
} from "@/lib/db";
import { formatRuntime } from "@/lib/format";
import { buildSpoilerFreeSummary } from "@/lib/review-summary";
import { ShowtimePicker, type ShowDTO } from "@/components/ShowtimePicker";
import { MovieReviewsSection } from "@/components/MovieReviewsSection";
import { MovieTrailerButton } from "@/components/MovieTrailerModalButton";

export const dynamic = "force-dynamic";

export default async function MovieDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const movie = await getMovieBySlug(slug);
  if (!movie) {
    notFound();
  }

  const [rawShows, screensMap, cinemasMap, reviews] = await Promise.all([
    listUpcomingShowsForMovie(movie.id),
    listScreensMap(),
    listCinemasMap(),
    listReviewsForMovie(movie.id),
  ]);

  const shows: ShowDTO[] = rawShows.map((s) => {
      const screen = screensMap.get(s.screenId)!;
      const cinema = cinemasMap.get(screen.cinemaId)!;
      return {
        id: s.id,
        startTime: s.startTime,
        format: s.format,
        language: s.language,
        priceTiers: s.priceTiers,
        screen: {
          id: screen.id,
          name: screen.name,
          format: screen.format,
          cinema,
        },
      };
    });

  const summary =
    movie.spoilerFreeSummary ||
    (await buildSpoilerFreeSummary({
      movieTitle: movie.title,
      director: movie.director,
      genres: movie.genres,
      moodTags: movie.moodTags,
      reviews,
    }));

  return (
    <div className="relative min-h-screen bg-[#060609] pb-24">
      <div className="relative overflow-hidden pt-24 pb-14">
        <div className="absolute inset-0 z-0">
          <img
            src={movie.backdropUrl}
            alt={movie.title}
            fetchPriority="high"
            className="h-full w-full object-cover opacity-45 blur-[2px] scale-105"
          />
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(180deg, rgba(6,6,9,0.55) 0%, ${movie.secondaryColor}44 45%, #060609 100%)`,
            }}
          />
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/50 px-4 py-1.5 text-xs text-zinc-300 backdrop-blur-md hover:bg-white/10 transition mb-8"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Program
          </Link>

          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[280px_1fr] items-end">
            <div
              className="mx-auto w-[220px] sm:w-[260px] lg:w-full overflow-hidden rounded-2xl border bg-zinc-950 shadow-2xl"
              style={{
                borderColor: `${movie.accentColor}66`,
                boxShadow: `0 25px 70px -15px ${movie.accentColor}55`,
              }}
            >
              <img
                src={movie.posterUrl}
                alt={movie.title}
                className="aspect-[2/3] w-full object-cover"
              />
            </div>

            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono uppercase tracking-widest">
                <span
                  className="rounded-full px-3 py-1 font-semibold text-black"
                  style={{ backgroundColor: movie.accentColor }}
                >
                  Now Showing
                </span>
                <span className="rounded-full border border-white/20 px-2.5 py-1 text-zinc-200">
                  {movie.rating}
                </span>
                <span className="flex items-center gap-1 text-zinc-300">
                  <Clock className="h-3.5 w-3.5" />
                  {formatRuntime(movie.durationMinutes)}
                </span>
                <span className="flex items-center gap-1 text-amber-300">
                  <Star className="h-3.5 w-3.5 fill-amber-300" />
                  {movie.imdbScore.toFixed(1)}
                </span>
              </div>

              <h1 className="font-serif text-4xl font-semibold text-white sm:text-6xl">
                {movie.title}
              </h1>

              <p className="text-lg font-medium" style={{ color: movie.accentColor }}>
                {movie.tagline}
              </p>

              <p className="max-w-3xl text-sm sm:text-base leading-relaxed text-zinc-300">
                {movie.synopsis}
              </p>

              <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2 text-xs">
                <div>
                  <span className="font-mono uppercase tracking-wider text-zinc-500">
                    Director
                  </span>
                  <p className="mt-1 text-sm font-medium text-white">
                    {movie.director}
                  </p>
                </div>
                <div>
                  <span className="font-mono uppercase tracking-wider text-zinc-500">
                    Starring
                  </span>
                  <p className="mt-1 text-sm text-zinc-200">
                    {movie.cast.join(", ")}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {movie.genres.map((g) => (
                  <span
                    key={g}
                    className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-zinc-300"
                  >
                    <Film className="h-3 w-3" style={{ color: movie.accentColor }} />
                    {g}
                  </span>
                ))}
                <MovieTrailerButton
                  trailerUrl={movie.trailerUrl}
                  movieTitle={movie.title}
                  accentColor={movie.accentColor}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-6">
        <ShowtimePicker shows={shows} accentColor={movie.accentColor} />
        <MovieReviewsSection
          slug={movie.slug}
          initialSummary={summary}
          initialReviews={reviews}
          accentColor={movie.accentColor}
        />
      </div>
    </div>
  );
}
