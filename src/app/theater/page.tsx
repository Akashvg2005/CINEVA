import Link from "next/link";
import { Building2 } from "lucide-react";
import { auth } from "@/lib/auth";
import { TheaterPortalClient } from "@/components/TheaterPortalClient";

export const dynamic = "force-dynamic";

export default async function TheaterPortalPage() {
  const session = await auth();
  const role = (session?.user as { role?: string } | undefined)?.role;

  if (!session?.user || (role !== "THEATER_OWNER" && role !== "ADMIN")) {
    return (
      <div className="mx-auto max-w-lg px-4 pt-36 pb-24 text-center space-y-5">
        <Building2 className="mx-auto h-10 w-10 text-sky-400" />
        <h1 className="font-serif text-3xl text-white">
          Theater Partner Access Required
        </h1>
        <p className="text-sm text-zinc-400">
          Sign in with a Theater Owner account (or try{" "}
          <code className="font-mono text-sky-300">owner@cineva.film</code> /{" "}
          <code className="font-mono text-sky-300">owner123</code>, or register a
          new Theater Owner) to manage screenings, timings, and auditoriums.
        </p>
        <Link
          href="/auth/signin"
          className="inline-block rounded-full bg-sky-400 px-6 py-2.5 text-xs font-semibold text-black hover:bg-sky-300 transition"
        >
          Go to Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pt-28 pb-24 sm:px-6 space-y-8">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-sky-300">
          CINEVA Theater Partner Studio
        </p>
        <h1 className="mt-1 font-serif text-4xl font-semibold text-white sm:text-5xl">
          Theaters, Movies &amp; Screenings
        </h1>
        <p className="mt-1.5 text-sm text-zinc-400">
          Publish films with Trailer &amp; IMDb marketing kits, assign them to
          preferred screens, and provision new theaters or owners.
        </p>
      </div>
      <TheaterPortalClient />
    </div>
  );
}
