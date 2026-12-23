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

  const navLinkClass = (
    active: boolean,
    tone: "default" | "sky" | "amber" = "default"
  ) => {
    const base =
      "cineva-jelly inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold tracking-wide backdrop-blur-xl";
    if (tone === "sky") {
      return `${base} ${
        active
          ? "border border-sky-300/60 bg-sky-400/30 text-sky-50 shadow-[0_0_26px_-4px_rgba(56,189,248,0.65),inset_0_1px_0_rgba(255,255,255,0.35)]"
          : "border border-sky-400/25 bg-sky-400/10 text-sky-200 hover:bg-sky-400/20 hover:border-sky-300/45"
      }`;
    }
    if (tone === "amber") {
      return `${base} ${
        active
          ? "border border-amber-300/60 bg-amber-400/30 text-amber-50 shadow-[0_0_26px_-4px_rgba(251,191,36,0.65),inset_0_1px_0_rgba(255,255,255,0.35)]"
          : "border border-amber-400/25 bg-amber-400/10 text-amber-200 hover:bg-amber-400/20 hover:border-amber-300/45"
      }`;
    }
    return `${base} ${
      active
        ? "border border-white/40 bg-white/22 text-white shadow-[0_0_24px_-6px_rgba(255,255,255,0.45),inset_0_1px_0_rgba(255,255,255,0.4)]"
        : "border border-transparent text-zinc-200 hover:border-white/20 hover:bg-white/10 hover:text-white"
    }`;
  };

  return (
    <header className="no-print fixed top-0 inset-x-0 z-40">
      <div className="mx-auto max-w-7xl px-3 pt-3 sm:px-6">
        <div className="flex h-16 items-center justify-between rounded-2xl border border-white/18 bg-white/[0.06] px-4 sm:px-5 backdrop-blur-2xl backdrop-saturate-150 shadow-[0_18px_50px_-18px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.22)]">
          {/* Brand Logo */}
          <Link
            href="/"
            className="group flex items-center gap-3"
            onClick={() => setMobileOpen(false)}
          >
            <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-200 via-amber-400 to-orange-500 text-black shadow-[0_0_22px_-2px_rgba(245,158,11,0.7)] transition group-hover:scale-105">
              <Clapperboard className="h-4.5 w-4.5" />
            </span>
            <div className="flex flex-col leading-none">
              <span className="font-serif text-xl font-bold tracking-[0.26em] text-white">
                CINEVA
              </span>
              <span className="mt-0.5 text-[9px] font-mono uppercase tracking-[0.3em] text-amber-300/90">
                Cinema House
              </span>
            </div>
          </Link>

          {/* Desktop Center Nav Pills */}
          <nav
            aria-label="Main navigation"
            className="hidden md:flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] p-1.5 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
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

          {/* Right Controls */}
          <div className="hidden md:flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleReducedMotion}
              aria-pressed={reducedMotion}
              title={reducedMotion ? "Enable animated backgrounds" : "Pause animations"}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition ${
                reducedMotion
                  ? "border-emerald-400/50 bg-emerald-400/20 text-emerald-200"
                  : "border-white/15 bg-white/[0.06] text-zinc-200 hover:border-white/35 hover:bg-white/15"
              }`}
            >
              {reducedMotion ? (
                <ZapOff className="h-4 w-4" />
              ) : (
                <Zap className="h-4 w-4 text-amber-300" />
              )}
            </button>

            {session?.user ? (
              <div className="flex items-center gap-2 pl-2 border-l border-white/15">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 text-xs font-medium text-white">
                  <User className="h-3.5 w-3.5 text-amber-300" />
                  <span className="max-w-[110px] truncate">{session.user.name}</span>
                </span>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/" })}
                  className="cineva-btn-glass px-3.5 py-2 text-xs"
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

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="flex md:hidden h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="mt-2 rounded-2xl border border-white/15 bg-[#0b0b16]/95 p-4 backdrop-blur-2xl md:hidden space-y-2 shadow-2xl">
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

            <div className="pt-3 mt-2 border-t border-white/10 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={toggleReducedMotion}
                className="cineva-btn-glass px-3.5 py-2 text-xs"
              >
                {reducedMotion ? <ZapOff className="h-3.5 w-3.5" /> : <Zap className="h-3.5 w-3.5 text-amber-300" />}
                {reducedMotion ? "Animations Off" : "Animations On"}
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
