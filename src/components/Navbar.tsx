"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { signOut, useSession } from "next-auth/react";
import {
  Building2,
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  Sparkles,
  Ticket,
  User,
  X,
} from "lucide-react";
import { UI_SPRING } from "@/lib/motion";
import { useMotionPreference } from "./MotionPreferenceProvider";
import { useTheme, type CinevaTheme } from "./ThemeProvider";

const THEME_SWATCHES: Array<{
  id: CinevaTheme;
  label: string;
  swatch: string;
  ring: string;
}> = [
  { id: "storm", label: "Storm Gray", swatch: "#1B1F24", ring: "#9FC3D9" },
  { id: "sky", label: "Pale Sky", swatch: "#EEF5FA", ring: "#3E7CB1" },
  { id: "honeydew", label: "Honeydew", swatch: "#F0F7F1", ring: "#3F7F52" },
];

export function Navbar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { reducedMotion, toggleReducedMotion } = useMotionPreference();
  const { theme, setTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hidden, setHidden] = useState(false);

  const role = (session?.user as { role?: string } | undefined)?.role;
  const isAdmin = role === "ADMIN";
  const isTheaterOwner = role === "THEATER_OWNER" || isAdmin;

  // Auto-hide on scroll down, reveal on scroll up
  useEffect(() => {
    let lastY = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        if (y > 120 && y > lastY + 8 && !mobileOpen) {
          setHidden(true);
        } else if (y < lastY - 6 || y < 80) {
          setHidden(false);
        }
        lastY = y;
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [mobileOpen]);

  const navItems = [
    { href: "/", label: "Now Showing", match: pathname === "/", icon: Sparkles },
    {
      href: "/tickets",
      label: "My Tickets",
      match: Boolean(pathname?.startsWith("/tickets")),
      icon: Ticket,
    },
    ...(isTheaterOwner
      ? [
          {
            href: "/theater",
            label: "Theater Portal",
            match: Boolean(pathname?.startsWith("/theater")),
            icon: Building2,
          },
        ]
      : []),
    ...(isAdmin
      ? [
          {
            href: "/admin",
            label: "Admin",
            match: Boolean(pathname?.startsWith("/admin")),
            icon: ShieldCheck,
          },
        ]
      : []),
  ];

  return (
    <header
      className="no-print fixed top-0 inset-x-0 z-40 transition-transform duration-300 ease-out"
      style={{
        transform: hidden ? "translate3d(0, -110%, 0)" : "translate3d(0, 0, 0)",
      }}
    >
      <div className="mx-auto max-w-7xl px-3 pt-3.5 sm:px-6">
        <div
          className="flex h-14 items-center justify-between rounded-full border border-[var(--hairline)] px-4 sm:px-5 transition-colors duration-500"
          style={{
            backgroundColor: "var(--surface-1-glass)",
            backdropFilter: "blur(20px)",
            WebkitBackdropFilter: "blur(20px)",
            boxShadow:
              "inset 0 1px 0 var(--top-highlight), 0 14px 36px -20px rgba(0,0,0,0.28)",
          }}
        >
          {/* Logo with drawing accent underline */}
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="group relative flex flex-col justify-center"
          >
            <span className="font-serif text-lg sm:text-xl font-medium tracking-[0.28em] text-[var(--text)] leading-none">
              CINEVA
            </span>
            <motion.span
              initial={reducedMotion ? { scaleX: 1 } : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="mt-1 h-[1.5px] w-full origin-left rounded-full"
              style={{ backgroundColor: "var(--accent)" }}
            />
          </Link>

          {/* Center Sliding Pill Nav */}
          <nav
            aria-label="Main navigation"
            className="hidden md:flex items-center gap-0.5"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors duration-150 ${
                    item.match
                      ? "text-[var(--accent-ink)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text)]"
                  }`}
                >
                  {item.match && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={UI_SPRING}
                      className="absolute inset-0 rounded-full"
                      style={{ backgroundColor: "var(--accent)" }}
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Utilities: 3-Swatch Theme Switcher + Motion + Account */}
          <div className="hidden md:flex items-center gap-2.5">
            {/* Theme Swatches */}
            <div
              role="group"
              aria-label="Choose color theme"
              className="inline-flex items-center gap-1 rounded-full border border-[var(--hairline)] bg-[var(--surface-2)]/70 p-1"
            >
              {THEME_SWATCHES.map((s) => {
                const active = theme === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setTheme(s.id)}
                    aria-label={s.label}
                    aria-pressed={active}
                    title={s.label}
                    className="h-4.5 w-4.5 rounded-full transition-transform duration-150 hover:scale-110"
                    style={{
                      backgroundColor: s.swatch,
                      boxShadow: active
                        ? `0 0 0 2px ${s.ring}`
                        : "inset 0 0 0 1px rgba(128,128,128,0.3)",
                      transform: active ? "scale(1.08)" : undefined,
                    }}
                  />
                );
              })}
            </div>

            <button
              type="button"
              onClick={toggleReducedMotion}
              aria-pressed={reducedMotion}
              title={reducedMotion ? "Enable motion" : "Reduce motion"}
              className={`rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors duration-150 ${
                reducedMotion
                  ? "border-[var(--accent)] text-[var(--accent)]"
                  : "border-[var(--hairline)] text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              {reducedMotion ? "Still" : "Motion"}
            </button>

            {session?.user ? (
              <div className="flex items-center gap-2 pl-2 border-l border-[var(--hairline)]">
                <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text)]">
                  <User className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
                  <span className="max-w-[96px] truncate">{session.user.name}</span>
                </span>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/" })}
                  className="cineva-btn-glass rounded-full px-3 py-1.5 text-xs"
                >
                  <LogOut className="h-3 w-3" />
                  <span>Out</span>
                </button>
              </div>
            ) : (
              <Link
                href="/auth/signin"
                className="cineva-btn-primary rounded-full px-4 py-1.5 text-xs"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </Link>
            )}
          </div>

          {/* Mobile Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="flex md:hidden h-9 w-9 items-center justify-center rounded-full border border-[var(--hairline)] text-[var(--text)]"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="cineva-glass-blur mt-2 rounded-2xl p-3 md:hidden space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium ${
                    item.match
                      ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold"
                      : "text-[var(--text)] hover:bg-[var(--surface-2)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </Link>
              );
            })}

            <div className="mt-2 pt-2.5 border-t border-[var(--hairline)] flex flex-wrap items-center justify-between gap-2 px-1">
              {/* Mobile Theme Swatches */}
              <div className="inline-flex items-center gap-2">
                {THEME_SWATCHES.map((s) => {
                  const active = theme === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setTheme(s.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium ${
                        active
                          ? "border-[var(--accent)] text-[var(--text)]"
                          : "border-[var(--hairline)] text-[var(--text-muted)]"
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{
                          backgroundColor: s.swatch,
                          boxShadow: "inset 0 0 0 1px rgba(128,128,128,0.4)",
                        }}
                      />
                      {s.id === "storm" ? "Storm" : s.id === "sky" ? "Sky" : "Dew"}
                    </button>
                  );
                })}
              </div>

              {session?.user ? (
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/" })}
                  className="cineva-btn-glass px-3.5 py-1.5 text-xs"
                >
                  Sign Out
                </button>
              ) : (
                <Link
                  href="/auth/signin"
                  onClick={() => setMobileOpen(false)}
                  className="cineva-btn-primary px-4 py-1.5 text-xs"
                >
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
