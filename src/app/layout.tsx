import type { Metadata } from "next";
import Link from "next/link";
import { Providers } from "@/components/Providers";
import { Navbar } from "@/components/Navbar";
import { AnimatedCinemaBg } from "@/components/AnimatedCinemaBg";
import { LazyBookingAssistant } from "@/components/LazyBookingAssistant";
import "./globals.css";

export const metadata: Metadata = {
  title: "CINEVA — Modern Cinema & Box Office",
  description:
    "Curated theatrical screenings, official trailers, IMDb insights, and interactive 3D auditorium seat booking.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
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
      <body className="min-h-full bg-[#f4f8fc] text-slate-900 flex flex-col selection:bg-sky-200 selection:text-slate-900">
        <Providers>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-sky-600 focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
          >
            Skip to main content
          </a>
          <AnimatedCinemaBg />
          <Navbar />
          <main id="main-content" className="relative flex-1">
            {children}
          </main>
          <LazyBookingAssistant />
          <footer className="no-print border-t border-slate-900/[0.08] bg-white/60 backdrop-blur-xl px-6 py-10 text-xs text-slate-500">
            <div className="mx-auto flex max-w-7xl flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center gap-3">
                  <span className="font-serif text-xl font-bold tracking-[0.24em] text-slate-900">
                    CINEVA
                  </span>
                  <span className="h-3 w-px bg-slate-300" />
                  <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-sky-700">
                    Cinema House
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  4K Laser Projection • Dolby Atmos • 35mm Archival Screenings
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-600">
                <Link href="/" className="hover:text-sky-700 transition">
                  Now Showing
                </Link>
                <Link href="/tickets" className="hover:text-sky-700 transition">
                  My Tickets
                </Link>
                <Link href="/theater" className="hover:text-sky-700 transition">
                  Theater Portal
                </Link>
                <Link href="/admin" className="hover:text-sky-700 transition">
                  Admin Console
                </Link>
              </div>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
