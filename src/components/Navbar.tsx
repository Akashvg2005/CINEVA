"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  Building2,
  Clapperboard,
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  Sparkles,
  Ticket,
  User,
  Wind,
  X,
} from "lucide-react";
import { useMotionPreference } from "./MotionPreferenceProvider";

export function Navbar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { reducedMotion, toggleReducedMotion } = useMotionPreference();
  const [mobileOpen, setMobileOpen] = useState(false);

  const role = (session?.user as { role?: string } | undefined)?.role;
  const isAdmin = role === "ADMIN";
  const isTheaterOwner = role === "THEATER_OWNER" || isAdmin;

  const navLinkClass = (active: boolean) =>
    `cineva-glass-interactive inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium tracking-wide ${
      active
        ? "bg-white/95 text-sky-700 shadow-[0_1px_2px_rgba(15,23,42,0.08),0_0_0_1px_rgba(2,132,199,0.22)] font-semibold"
        : "text-slate-600 hover:bg-white/70 hover:text-slate-900"
    }`;

  return (
    <header className="no-print fixed top-0 inset-x-0 z-40">
      <div className="mx-auto max-w-7xl px-3 pt-3 sm:px-6">
        <div className="flex h-15 items-center justify-between rounded-2xl border border-white/90 bg-white/65 px-4 sm:px-5 backdrop-blur-2xl backdrop-saturate-150 shadow-[0_1px_0_rgba(255,255,255,0.95)_inset,0_0_0_1px_rgba(15,23,42,0.06),0_12px_36px_-18px_rgba(15,23,42,0.16)]">
          {/* Brand */}
          <Link
            href="/"
            className="group flex items-center gap-2.5"
            onClick={() => setMobileOpen(false)}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-sky-700 text-white shadow-[0_6px_16px_-6px_rgba(2,132,199,0.65)] transition group-hover:opacity-95">
              <Clapperboard className="h-4 w-4" />
            </span>
            <div className="flex flex-col leading-none">
              <span className="font-serif text-lg font-bold tracking-[0.24em] text-slate-900">
                CINEVA
              </span>
              <span className="mt-0.5 text-[8.5px] font-mono uppercase tracking-[0.28em] text-sky-700/80">
                Cinema House
              </span>
            </div>
          </Link>

          {/* Desktop Center Segmented Glass Nav */}
          <nav
            aria-label="Main navigation"
            className="hidden md:flex items-center gap-1 rounded-full border border-slate-900/[0.06] bg-sky-100/45 p-1 backdrop-blur-xl"
          >
            <Link href="/" className={navLinkClass(pathname === "/")}>
              <Sparkles className="h-3.5 w-3.5" />
              Now Showing
            </Link>
            <Link
              href="/tickets"
              className={navLinkClass(Boolean(pathname?.startsWith("/tickets")))}
            >
              <Ticket className="h-3.5 w-3.5" />
              My Tickets
            </Link>
            {isTheaterOwner && (
              <Link
                href="/theater"
                className={navLinkClass(Boolean(pathname?.startsWith("/theater")))}
              >
                <Building2 className="h-3.5 w-3.5" />
                Theater Portal
              </Link>
            )}
            {isAdmin && (
              <Link
                href="/admin"
                className={navLinkClass(Boolean(pathname?.startsWith("/admin")))}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin
              </Link>
            )}
          </nav>

          {/* Right Controls */}
          <div className="hidden md:flex items-center gap-2">
            <button
              type="button"
              onClick={toggleReducedMotion}
              aria-pressed={reducedMotion}
              title={reducedMotion ? "Enable ambient drift" : "Pause ambient drift"}
              className={`cineva-btn-glass h-9 w-9 p-0 ${
                reducedMotion ? "border-sky-500/40 bg-sky-100/80 text-sky-700" : "text-slate-600"
              }`}
            >
              <Wind className="h-4 w-4" />
            </button>

            {session?.user ? (
              <div className="flex items-center gap-2 pl-2 border-l border-slate-900/10">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-900/[0.08] bg-white/75 px-3 py-1.5 text-xs font-medium text-slate-700">
                  <User className="h-3.5 w-3.5 text-sky-600" />
                  <span className="max-w-[110px] truncate">{session.user.name}</span>
                </span>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/" })}
                  className="cineva-btn-glass px-3.5 py-1.5 text-xs"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            ) : (
              <Link href="/auth/signin" className="cineva-btn-primary px-5 py-2 text-xs">
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </Link>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="cineva-btn-glass flex md:hidden h-9 w-9 p-0 rounded-xl"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="mt-2 rounded-2xl border border-white/90 bg-white/88 p-3.5 backdrop-blur-2xl md:hidden space-y-1.5 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.22),0_0_0_1px_rgba(15,23,42,0.06)]">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className={`flex ${navLinkClass(pathname === "/")} w-full py-2.5`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Now Showing
            </Link>
            <Link
              href="/tickets"
              onClick={() => setMobileOpen(false)}
              className={`flex ${navLinkClass(Boolean(pathname?.startsWith("/tickets")))} w-full py-2.5`}
            >
              <Ticket className="h-3.5 w-3.5" />
              My Tickets
            </Link>
            {isTheaterOwner && (
              <Link
                href="/theater"
                onClick={() => setMobileOpen(false)}
                className={`flex ${navLinkClass(Boolean(pathname?.startsWith("/theater")))} w-full py-2.5`}
              >
                <Building2 className="h-3.5 w-3.5" />
                Theater Portal
              </Link>
            )}
            {isAdmin && (
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className={`flex ${navLinkClass(Boolean(pathname?.startsWith("/admin")))} w-full py-2.5`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin
              </Link>
            )}

            <div className="pt-2.5 mt-2 border-t border-slate-900/[0.08] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={toggleReducedMotion}
                className="cineva-btn-glass px-3.5 py-2 text-xs"
              >
                <Wind className="h-3.5 w-3.5 text-sky-600" />
                {reducedMotion ? "Motion Off" : "Motion On"}
              </button>

              {session?.user ? (
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/" })}
                  className="cineva-btn-glass px-4 py-2 text-xs"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              ) : (
                <Link
                  href="/auth/signin"
                  onClick={() => setMobileOpen(false)}
                  className="cineva-btn-primary px-5 py-2 text-xs"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
