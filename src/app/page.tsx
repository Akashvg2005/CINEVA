import { listMovies } from "@/lib/db";
import { HomeShowcase } from "@/components/HomeShowcase";
import type { MovieDTO } from "@/components/HeroTrailer";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let movies: MovieDTO[] = [];
  let dbError = false;

  try {
    movies = await listMovies();
  } catch (err) {
    console.error("Failed to fetch movies from Firestore:", err);
    dbError = true;
  }

  if (dbError) {
    return (
      <div className="mx-auto max-w-2xl px-6 pt-36 pb-24 text-center space-y-4">
        <p className="font-mono text-xs uppercase tracking-[0.25em] text-amber-400">
          Firebase Firestore Setup Required
        </p>
        <h1 className="font-serif text-4xl text-white">
          Connect Cloud Firestore to Launch CINEVA
        </h1>
        <p className="text-sm text-zinc-400 leading-relaxed">
          Configure <code className="font-mono text-zinc-200">FIREBASE_PROJECT_ID</code> and{" "}
          <code className="font-mono text-zinc-200">FIREBASE_SERVICE_ACCOUNT_JSON</code> (or{" "}
          <code className="font-mono text-zinc-200">FIRESTORE_EMULATOR_HOST</code>) in{" "}
          <code className="font-mono text-zinc-200">.env</code>, then run{" "}
          <code className="font-mono text-amber-300">npm run db:seed</code>.
        </p>
      </div>
    );
  }

  return <HomeShowcase movies={movies} />;
}
