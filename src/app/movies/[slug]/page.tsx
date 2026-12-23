import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, Clock, ExternalLink, Star } from "lucide-react";
import {
  getMovieBySlug,
  listCinemasMap,
  listReviewsForMovie,
  listScreensMap,
  listUpcomingShowsForMovie,
} from "@/lib/db";
import { formatRuntime } from "@/lib/format";
import { resolveMovieImdbUrl } from "@/lib/media-links";
import { CountUp } from "@/components/CountUp";
import { MagneticWrap } from "@/components/MagneticButton";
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
    `Audience spotlight: ${movie.title}, directed by ${movie.director}, is praised for its ${
      movie.moodTags.slice(0, 2).join(" and ") || "cinematic"
    } tone. Best experienced on a large laser screen with immersive sound.`;

  return (
    <div className="relative min-h-screen pb-24">
      {/* Always-dark cinema stage header so trailers & artwork feel theatrical in every theme */}
      <div className="cineva-stage relative overflow-hidden pt-24 pb-16">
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
              background:
                "linear-gradient(180deg, rgba(16,20,25,0.45) 0%, rgba(16,20,25,0.68) 65%, var(--ink) 100%)",
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(90deg, rgba(16,20,25,0.9) 0%, rgba(16,20,25,0.58) 55%, transparent 100%)",
            }}
          />
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 space-y-8">
          <Link href="/" className="cineva-btn-stage rounded-full px-4 py-1.5 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Program</span>
          </Link>

          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[270px_1fr] items-end">
            <div className="mx-auto w-[210px] sm:w-[250px] lg:w-full overflow-hidden rounded-[14px] border border-white/25 bg-[#11151a] shadow-2xl">
              <img
                src={movie.posterUrl}
                alt={movie.title}
                className="aspect-[2/3] w-full object-cover"
              />
            </div>

            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-3 font-sans text-[11px] uppercase tracking-[0.14em] text-[#b9c4cf]">
                <span className="font-semibold text-[#e9edf2]">Now Showing</span>
                <span className="text-white/25">·</span>
                <span className="text-[#e9edf2]">{movie.rating}</span>
                <span className="text-white/25">·</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {formatRuntime(movie.durationMinutes)}
                </span>
                {movie.releaseDate && (
                  <>
                    <span className="text-white/25">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {movie.releaseDate.slice(0, 10)}
                    </span>
                  </>
                )}
                <span className="text-white/25">·</span>
                <span className="inline-flex items-center gap-1 font-mono font-semibold tabular-nums text-[#e0a458]">
                  <Star className="h-3 w-3 fill-current" />
                  <CountUp value={movie.imdbScore} decimals={1} duration={650} />
                  <span>/10</span>
                </span>
              </div>

              <h1
                className="font-serif font-medium tracking-[-0.025em] text-[#f4f7fa] leading-[0.98]"
                style={{ fontSize: "clamp(40px, 6vw, 76px)" }}
              >
                {movie.title}
              </h1>

              <p className="font-serif italic text-xl sm:text-2xl text-[#d6e2ec]">
                {movie.tagline}
              </p>

              <p className="max-w-3xl text-sm sm:text-[15px] leading-relaxed text-[#c9d3dc]">
                {movie.synopsis}
              </p>

              <div className="flex flex-wrap gap-x-8 gap-y-3 pt-1 text-xs">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#9aa5b1]">
                    Director
                  </span>
                  <p className="mt-0.5 text-sm font-medium text-[#f4f7fa]">
                    {movie.director}
                  </p>
                </div>
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#9aa5b1]">
                    Starring
                  </span>
                  <p className="mt-0.5 text-sm text-[#e9edf2]">
                    {movie.cast.join(", ")}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {movie.genres.map((g) => (
                  <span
                    key={g}
                    className="rounded-full border border-white/15 bg-white/[0.08] px-3 py-1 text-[10px] uppercase tracking-[0.12em] text-[#e9edf2]"
                  >
                    {g}
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <MagneticWrap strength={4}>
                  <MovieTrailerButton
                    trailerUrl={movie.trailerUrl}
                    movieTitle={movie.title}
                    variant="hero"
                    label="Watch Official Trailer"
                  />
                </MagneticWrap>

                {imdbHref && (
                  <a
                    href={imdbHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cineva-btn-stage px-6 py-3.5 text-xs uppercase tracking-[0.1em]"
                  >
                    <span>IMDb {movie.imdbScore.toFixed(1)} · View Page</span>
                    <ExternalLink className="h-3.5 w-3.5 opacity-80" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-8">
        <ShowtimePicker shows={shows} />
        <MovieReviewsSection
          slug={movie.slug}
          initialSummary={summary}
          initialReviews={reviews}
        />
      </div>
    </div>
  );
}
