import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Clock,
  ExternalLink,
  Film,
  Star,
} from "lucide-react";
import {
  getMovieBySlug,
  listCinemasMap,
  listReviewsForMovie,
  listScreensMap,
  listUpcomingShowsForMovie,
} from "@/lib/db";
import { formatRuntime } from "@/lib/format";
import { resolveMovieImdbUrl } from "@/lib/media-links";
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

  const shows: ShowDTO[] = rawShows.flatMap((s) => {
    const screen = screensMap.get(s.screenId);
    const cinema = screen ? cinemasMap.get(screen.cinemaId) : undefined;
    if (!screen || !cinema) return [];
    return [
      {
        id: s.id,
        startTime: s.startTime,
        format: s.format,
        language: s.language,
        priceTiers: s.priceTiers,
        screen: {
          id: screen.id,
          name: screen.name,
          format: screen.format,
          cinema: {
            id: cinema.id,
            name: cinema.name,
            city: cinema.city,
            address: cinema.address,
          },
        },
      },
    ];
  });

  const imdbHref = resolveMovieImdbUrl(movie);

  const summary =
    movie.spoilerFreeSummary ||
    `Audience spotlight: ${movie.title}, directed by ${movie.director}, is praised for its ${movie.moodTags
      .slice(0, 2)
      .join(" and ") || "cinematic"} tone. Best experienced on a large laser screen with immersive sound.`;

  return (
    <div className="relative min-h-screen pt-24 pb-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-8">
        <Link href="/" className="cineva-btn-glass px-4 py-1.5 text-xs">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Program
        </Link>

        {/* Framed Editorial Movie Header */}
        <div className="relative overflow-hidden rounded-[2rem] border border-white/90 bg-slate-900 shadow-[0_28px_64px_-28px_rgba(15,23,42,0.34),0_0_0_1px_rgba(15,23,42,0.06)]">
          <div className="absolute inset-0 z-0">
            <img
              src={movie.backdropUrl}
              alt={movie.title}
              fetchPriority="high"
              className="h-full w-full object-cover opacity-55 scale-[1.02]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950/92 via-slate-950/72 to-slate-950/35" />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/88 via-transparent to-slate-950/25" />
          </div>

          <div className="relative z-10 grid grid-cols-1 gap-8 p-6 sm:p-10 lg:grid-cols-[240px_1fr] lg:p-12 items-end">
            <div className="mx-auto w-[200px] sm:w-[230px] lg:w-full overflow-hidden rounded-2xl border border-white/40 bg-slate-950 shadow-2xl">
              <img
                src={movie.posterUrl}
                alt={movie.title}
                className="aspect-[2/3] w-full object-cover"
              />
            </div>

            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em]">
                <span className="rounded-full bg-sky-500/90 px-3 py-1 font-semibold text-white">
                  Now Showing
                </span>
                <span className="rounded-full border border-white/25 bg-white/15 px-2.5 py-1 text-white backdrop-blur-md">
                  {movie.rating}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/12 px-2.5 py-1 text-white backdrop-blur-md">
                  <Clock className="h-3 w-3 text-sky-200" />
                  {formatRuntime(movie.durationMinutes)}
                </span>
                {movie.releaseDate && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/12 px-2.5 py-1 text-white/90 backdrop-blur-md">
                    <Calendar className="h-3 w-3 text-sky-200" />
                    {movie.releaseDate.slice(0, 10)}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/15 px-2.5 py-1 text-white backdrop-blur-md">
                  <Star className="h-3 w-3 fill-sky-300 text-sky-300" />
                  {movie.imdbScore.toFixed(1)} / 10
                </span>
              </div>

              <h1 className="font-serif text-4xl font-semibold text-white sm:text-6xl leading-[1.02]">
                {movie.title}
              </h1>

              <p className="text-lg font-medium text-sky-200">{movie.tagline}</p>

              <p className="max-w-3xl text-sm leading-relaxed text-slate-200/90 sm:text-[15px]">
                {movie.synopsis}
              </p>

              <div className="flex flex-wrap gap-x-8 gap-y-2 pt-1 text-xs">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400">
                    Director
                  </span>
                  <p className="mt-0.5 text-sm font-medium text-white">
                    {movie.director}
                  </p>
                </div>
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400">
                    Starring
                  </span>
                  <p className="mt-0.5 text-sm text-slate-200">
                    {movie.cast.join(", ")}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {movie.genres.map((g) => (
                  <span
                    key={g}
                    className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] text-white backdrop-blur-md"
                  >
                    <Film className="h-3 w-3 text-sky-300" />
                    {g}
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <MovieTrailerButton
                  trailerUrl={movie.trailerUrl}
                  movieTitle={movie.title}
                  accentColor="#38bdf8"
                  variant="hero"
                  label="Watch Official Trailer"
                />

                {imdbHref && (
                  <a
                    href={imdbHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cineva-btn-glass-dark px-6 py-3 text-sm"
                  >
                    <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-900 leading-none">
                      IMDb
                    </span>
                    <span>{movie.imdbScore.toFixed(1)} · View Page</span>
                    <ExternalLink className="h-3.5 w-3.5 opacity-80" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>

        <ShowtimePicker shows={shows} accentColor="#0284c7" />
        <MovieReviewsSection
          slug={movie.slug}
          initialSummary={summary}
          initialReviews={reviews}
          accentColor="#0284c7"
        />
      </div>
    </div>
  );
}
