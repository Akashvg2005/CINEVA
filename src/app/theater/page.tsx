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
      <div className="mx-auto max-w-lg px-4 pt-36 pb-24 text-center">
        <div className="cineva-panel rounded-3xl p-10 space-y-4">
          <Building2 className="mx-auto h-10 w-10 text-[var(--accent)]" />
          <h1 className="font-serif text-3xl font-medium text-[var(--text)]">
            Theater Partner Access Required
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Sign in with a Theater Owner account (try{" "}
            <code className="font-mono text-[var(--accent)]">owner@cineva.film</code> /{" "}
            <code className="font-mono text-[var(--accent)]">owner123</code>, or register a
            new Theater Owner) to manage screenings, movies, and venues.
          </p>
          <Link href="/auth/signin" className="cineva-btn-primary px-6 py-2.5 text-xs">
            Go to Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pt-28 pb-24 sm:px-6 space-y-8">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--accent)]">
          CINEVA Theater Partner Studio
        </p>
        <h1 className="mt-1 font-serif text-4xl font-medium text-[var(--text)] sm:text-5xl">
          Theaters, Movies &amp; Screenings
        </h1>
        <p className="mt-1.5 text-sm text-[var(--text-muted)]">
          Publish films with Trailer &amp; IMDb marketing kits, assign them to
          preferred screens, and provision new theaters or owners.
        </p>
      </div>
      <TheaterPortalClient />
    </div>
  );
}
