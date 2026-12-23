import type { Metadata } from "next";
import Link from "next/link";
import { Providers } from "@/components/Providers";
import { Navbar } from "@/components/Navbar";
import { AnimatedCinemaBg } from "@/components/AnimatedCinemaBg";
import { LazyBookingAssistant } from "@/components/LazyBookingAssistant";
import "./globals.css";

export const metadata: Metadata = {
  title: "CINEVA — Luxury Cinema & Digital Box Office",
  description:
    "Curated theatrical screenings, official trailers, IMDb insights, and interactive 3D auditorium seat booking.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark h-full antialiased" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full bg-[#07070a] text-[#f5f4f0] flex flex-col selection:bg-amber-400/30 selection:text-white">
        <Providers>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-amber-400 focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-black"
          >
            Skip to main content
          </a>
          <AnimatedCinemaBg />
          <Navbar />
          <main id="main-content" className="relative flex-1">
            {children}
          </main>
          <LazyBookingAssistant />
          <footer className="no-print border-t border-white/[0.08] bg-[#050508] px-6 py-12 text-xs text-zinc-500">
            <div className="mx-auto flex max-w-7xl flex-col gap-8 md:flex-row md:items-center md:justify-between">
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <span className="font-serif text-xl font-semibold tracking-[0.28em] text-[#f5f4f0]">
                    CINEVA
                  </span>
                  <span className="h-3 w-px bg-white/15" />
                  <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-amber-300/80">
                    Theatrical House
                  </span>
                </div>
                <p className="text-xs text-zinc-500">
                  4K Laser Projection • Dolby Atmos • 35mm Archival Screenings
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-zinc-400">
                <Link href="/" className="hover:text-white transition">
                  Now Showing
                </Link>
                <Link href="/tickets" className="hover:text-white transition">
                  My Tickets
                </Link>
                <Link href="/theater" className="hover:text-white transition">
                  Theater Partner Portal
                </Link>
                <Link href="/admin" className="hover:text-white transition">
                  Studio Console
                </Link>
              </div>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
