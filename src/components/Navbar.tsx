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
  X,
  Zap,
  ZapOff,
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

  const navLinkClass = (active: boolean, tone: "default" | "sky" | "amber" = "default") => {
    const base =
      "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium tracking-wide transition-all duration-200";
    if (tone === "sky") {
      return `${base} ${
        active
          ? "bg-sky-400/18 text-sky-200 ring-1 ring-sky-400/35"
          : "text-sky-300/80 hover:bg-sky-400/10 hover:text-sky-200"
      }`;
    }
    if (tone === "amber") {
      return `${base} ${
        active
          ? "bg-amber-400/18 text-amber-200 ring-1 ring-amber-400/35"
          : "text-amber-300/80 hover:bg-amber-400/10 hover:text-amber-200"
      }`;
    }
    return `${base} ${
      active
        ? "bg-white/12 text-white ring-1 ring-white/20"
        : "text-zinc-400 hover:bg-white/[0.06] hover:text-white"
    }`;
  };

  return (
    <header className="no-print fixed top-0 inset-x-0 z-40">
      <div className="mx-auto max-w-7xl px-3 pt-3 sm:px-6">
        <div className="flex h-14 items-center justify-between rounded-2xl border border-white/[0.09] bg-[#09090f]/80 px-4 backdrop-blur-2xl shadow-[0_12px_40px_-16px_rgba(0,0,0,0.85)]">
          {/* Brand */}
          <Link
            href="/"
            className="group flex items-center gap-2.5"
            onClick={() => setMobileOpen(false)}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 via-amber-400 to-orange-500 text-black shadow-lg shadow-amber-500/20 transition group-hover:scale-105">
              <Clapperboard className="h-4 w-4" />
            </span>
            <div className="flex flex-col leading-none">
              <span className="font-serif text-lg font-bold tracking-[0.26em] text-white">
                CINEVA
              </span>
              <span className="text-[8.5px] font-mono uppercase tracking-[0.28em] text-amber-300/75 mt-0.5">
                Cinema House
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav
            aria-label="Main navigation"
            className="hidden md:flex items-center gap-1"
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
                className={navLinkClass(
                  Boolean(pathname?.startsWith("/theater")),
                  "sky"
                )}
              >
                <Building2 className="h-3.5 w-3.5" />
                Theater Portal
              </Link>
            )}
            {isAdmin && (
              <Link
                href="/admin"
                className={navLinkClass(
                  Boolean(pathname?.startsWith("/admin")),
                  "amber"
                )}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin
              </Link>
            )}
          </nav>

          {/* Right Utilities */}
          <div className="hidden md:flex items-center gap-2">
            <button
              type="button"
              onClick={toggleReducedMotion}
              aria-pressed={reducedMotion}
              title={reducedMotion ? "Enable cinematic motion" : "Reduce motion"}
              className={`flex h-8 w-8 items-center justify-center rounded-full border transition ${
                reducedMotion
                  ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-300"
                  : "border-white/10 bg-white/[0.04] text-zinc-400 hover:border-white/25 hover:text-white"
              }`}
            >
              {reducedMotion ? (
                <ZapOff className="h-3.5 w-3.5" />
              ) : (
                <Zap className="h-3.5 w-3.5" />
              )}
            </button>

            {session?.user ? (
              <div className="flex items-center gap-2 pl-2 border-l border-white/10">
                <span className="flex items-center gap-1.5 rounded-full bg-white/[0.05] px-2.5 py-1 text-xs text-zinc-200 border border-white/10">
                  <User className="h-3 w-3 text-amber-300" />
                  <span className="max-w-[110px] truncate">{session.user.name}</span>
                </span>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/" })}
                  className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/10 hover:text-white transition"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            ) : (
              <Link
                href="/auth/signin"
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-black hover:bg-amber-300 transition"
              >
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
            className="flex md:hidden h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-zinc-200"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="mt-2 rounded-2xl border border-white/10 bg-[#0b0b12]/95 p-4 backdrop-blur-2xl md:hidden space-y-2 shadow-2xl">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className={`flex ${navLinkClass(pathname === "/")} w-full`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Now Showing
            </Link>
            <Link
              href="/tickets"
              onClick={() => setMobileOpen(false)}
              className={`flex ${navLinkClass(Boolean(pathname?.startsWith("/tickets")))} w-full`}
            >
              <Ticket className="h-3.5 w-3.5" />
              My Tickets
            </Link>
            {isTheaterOwner && (
              <Link
                href="/theater"
                onClick={() => setMobileOpen(false)}
                className={`flex ${navLinkClass(Boolean(pathname?.startsWith("/theater")), "sky")} w-full`}
              >
                <Building2 className="h-3.5 w-3.5" />
                Theater Portal
              </Link>
            )}
            {isAdmin && (
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className={`flex ${navLinkClass(Boolean(pathname?.startsWith("/admin")), "amber")} w-full`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin
              </Link>
            )}

            <div className="pt-2 mt-2 border-t border-white/10 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={toggleReducedMotion}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-xs text-zinc-300"
              >
                {reducedMotion ? <ZapOff className="h-3.5 w-3.5" /> : <Zap className="h-3.5 w-3.5" />}
                {reducedMotion ? "Motion Off" : "Motion On"}
              </button>

              {session?.user ? (
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/" })}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              ) : (
                <Link
                  href="/auth/signin"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-black"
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
