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

  // Instant deterministic fallback so SSR never stalls waiting on external LLM APIs
  const summary =
    movie.spoilerFreeSummary ||
    `Audience spotlight: ${movie.title}, directed by ${movie.director}, is praised for its ${movie.moodTags
      .slice(0, 2)
      .join(" and ") || "cinematic"} tone. Best experienced on a large laser screen with immersive sound.`;

  return (
    <div className="relative min-h-screen bg-[#07070a] pb-24">
      {/* Cinematic Backdrop Header */}
      <div className="relative overflow-hidden pt-24 pb-16">
        <div className="absolute inset-0 z-0">
          <img
            src={movie.backdropUrl}
            alt={movie.title}
            fetchPriority="high"
            className="h-full w-full object-cover opacity-55 scale-[1.03]"
          />
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(180deg, rgba(7,7,10,0.45) 0%, ${movie.secondaryColor}40 42%, #07070a 100%)`,
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#07070a]/90 via-[#07070a]/55 to-transparent" />
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/50 px-4 py-1.5 text-xs text-zinc-200 backdrop-blur-md hover:bg-white/10 transition mb-8"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Program
          </Link>

          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[270px_1fr] items-end">
            {/* Poster Frame */}
            <div
              className="mx-auto w-[220px] sm:w-[250px] lg:w-full overflow-hidden rounded-2xl border bg-zinc-950 shadow-2xl"
              style={{
                borderColor: `${movie.accentColor}66`,
                boxShadow: `0 28px 70px -20px ${movie.accentColor}55`,
              }}
            >
              <img
                src={movie.posterUrl}
                alt={movie.title}
                className="aspect-[2/3] w-full object-cover"
              />
            </div>

            {/* Movie Details & Marketing Actions */}
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-mono uppercase tracking-[0.16em]">
                <span
                  className="rounded-full px-3 py-1 font-semibold text-black"
                  style={{ backgroundColor: movie.accentColor }}
                >
                  Now Showing
                </span>
                <span className="rounded-full border border-white/15 bg-black/45 px-2.5 py-1 text-zinc-200">
                  {movie.rating}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/40 px-2.5 py-1 text-zinc-200">
                  <Clock className="h-3 w-3 text-zinc-400" />
                  {formatRuntime(movie.durationMinutes)}
                </span>
                {movie.releaseDate && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/40 px-2.5 py-1 text-zinc-300">
                    <Calendar className="h-3 w-3 text-zinc-400" />
                    {movie.releaseDate.slice(0, 10)}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-full border border-[#f5c518]/35 bg-[#f5c518]/12 px-2.5 py-1 text-[#f5c518]">
                  <Star className="h-3 w-3 fill-[#f5c518]" />
                  {movie.imdbScore.toFixed(1)} / 10
                </span>
              </div>

              <h1 className="font-serif text-4xl font-semibold text-white sm:text-6xl leading-[1.02]">
                {movie.title}
              </h1>

              <p
                className="text-lg font-medium tracking-wide"
                style={{ color: movie.accentColor }}
              >
                {movie.tagline}
              </p>

              <p className="max-w-3xl text-sm leading-relaxed text-zinc-300 sm:text-[15px]">
                {movie.synopsis}
              </p>

              <div className="flex flex-wrap gap-x-8 gap-y-3 pt-1 text-xs">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
                    Director
                  </span>
                  <p className="mt-0.5 text-sm font-medium text-white">
                    {movie.director}
                  </p>
                </div>
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
                    Starring
                  </span>
                  <p className="mt-0.5 text-sm text-zinc-200">
                    {movie.cast.join(", ")}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {movie.genres.map((g) => (
                  <span
                    key={g}
                    className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-[11px] text-zinc-200"
                  >
                    <Film className="h-3 w-3" style={{ color: movie.accentColor }} />
                    {g}
                  </span>
                ))}
              </div>

              {/* Marketing & Discovery Action Bar */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <MovieTrailerButton
                  trailerUrl={movie.trailerUrl}
                  movieTitle={movie.title}
                  accentColor={movie.accentColor}
                  variant="hero"
                  label="Watch Official Trailer"
                />

                {imdbHref && (
                  <a
                    href={imdbHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-[#f5c518]/45 bg-[#f5c518]/15 px-6 py-3.5 text-sm font-semibold text-[#f5c518] backdrop-blur-md hover:bg-[#f5c518]/25 transition"
                  >
                    <span className="rounded bg-[#f5c518] px-1.5 py-0.5 font-mono text-[10px] font-bold text-black leading-none">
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
      </div>

      {/* Showtimes & Reviews */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-4">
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
