"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  Accessibility,
  Building2,
  Film,
  LogIn,
  LogOut,
  ShieldCheck,
  Ticket,
  User,
} from "lucide-react";
import { useMotionPreference } from "./MotionPreferenceProvider";

export function Navbar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { reducedMotion, toggleReducedMotion } = useMotionPreference();
  const role = (session?.user as { role?: string } | undefined)?.role;
  const isAdmin = role === "ADMIN";
  const isTheaterOwner = role === "THEATER_OWNER" || isAdmin;

  return (
    <header className="no-print fixed top-0 inset-x-0 z-40 border-b border-white/10 bg-[#060609]/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="group flex items-center gap-3">
          <span className="relative flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/5 transition group-hover:border-amber-400/60">
            <Film className="h-4 w-4 text-amber-300" />
          </span>
          <div className="flex flex-col">
            <span className="font-serif text-xl font-semibold tracking-[0.28em] text-white">
              CINEVA
            </span>
            <span className="text-[9px] font-mono uppercase tracking-[0.3em] text-zinc-400">
              Theatrical House
            </span>
          </div>
        </Link>

        <nav
          aria-label="Main navigation"
          className="flex items-center gap-1.5 sm:gap-4 text-sm"
        >
          <Link
            href="/"
            className={`rounded-full px-3 py-1.5 transition ${
              pathname === "/"
                ? "bg-white/10 text-white"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Now Showing
          </Link>
          <Link
            href="/tickets"
            className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 transition ${
              pathname?.startsWith("/tickets")
                ? "bg-white/10 text-white"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <Ticket className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">My Tickets</span>
          </Link>

          {isTheaterOwner && (
            <Link
              href="/theater"
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 transition ${
                pathname?.startsWith("/theater")
                  ? "bg-sky-400/20 text-sky-300"
                  : "text-sky-300/80 hover:text-sky-300"
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Theater Portal</span>
            </Link>
          )}

          {isAdmin && (
            <Link
              href="/admin"
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 transition ${
                pathname?.startsWith("/admin")
                  ? "bg-amber-400/20 text-amber-300"
                  : "text-amber-300/80 hover:text-amber-300"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Admin</span>
            </Link>
          )}

          <button
            type="button"
            onClick={toggleReducedMotion}
            aria-pressed={reducedMotion}
            title="Toggle reduced motion mode"
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-mono transition ${
              reducedMotion
                ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-300"
                : "border-white/15 bg-white/5 text-zinc-400 hover:text-white"
            }`}
          >
            <Accessibility className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">
              {reducedMotion ? "Motion: Off" : "Motion: On"}
            </span>
          </button>

          {session?.user ? (
            <div className="flex items-center gap-2 pl-2 border-l border-white/10">
              <span className="hidden sm:flex items-center gap-1.5 text-xs text-zinc-300">
                <User className="h-3.5 w-3.5 text-amber-300" />
                {session.user.name}
              </span>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/" })}
                className="flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/10 hover:text-white transition"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          ) : (
            <Link
              href="/auth/signin"
              className="flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-white/20 transition"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Sign In</span>
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
