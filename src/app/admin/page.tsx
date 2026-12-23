import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { auth } from "@/lib/auth";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await auth();
  const role = (session?.user as { role?: string } | undefined)?.role;

  if (!session?.user || role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-lg px-4 pt-36 pb-24 text-center space-y-5">
        <ShieldAlert className="mx-auto h-10 w-10 text-amber-400" />
        <h1 className="font-serif text-3xl text-white">Admin Access Required</h1>
        <p className="text-sm text-zinc-400">
          Sign in with an administrator account (e.g.{" "}
          <code className="font-mono text-zinc-200">admin@cineva.film</code>) to
          manage films, showtimes, pricing, and box office analytics.
        </p>
        <Link
          href="/auth/signin"
          className="inline-block rounded-full bg-amber-400 px-6 py-2.5 text-xs font-semibold text-black hover:bg-amber-300 transition"
        >
          Go to Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pt-28 pb-24 sm:px-6 space-y-8">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-amber-300">
          CINEVA Operations
        </p>
        <h1 className="mt-1 font-serif text-4xl font-semibold text-white sm:text-5xl">
          Studio &amp; Box Office Console
        </h1>
        <p className="mt-1.5 text-sm text-zinc-400">
          Track revenue, manage catalog marketing kits, schedule screenings, and
          onboard new theaters and owners.
        </p>
      </div>
      <AdminDashboardClient />
    </div>
  );
}
