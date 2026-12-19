import type { Metadata } from "next";
import { Providers } from "@/components/Providers";
import { Navbar } from "@/components/Navbar";
import { LazyBookingAssistant } from "@/components/LazyBookingAssistant";
import "./globals.css";

export const metadata: Metadata = {
  title: "CINEVA — Cinema Reimagined",
  description:
    "Cinematic AI-powered movie ticket booking with 3D auditorium seat selection and poster-graded motion.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark h-full antialiased">
      <body className="min-h-full bg-[#060609] text-zinc-100 flex flex-col selection:bg-amber-400/30 selection:text-white">
        <Providers>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-amber-400 focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-black"
          >
            Skip to main content
          </a>
          <div className="film-grain pointer-events-none fixed inset-0 z-50 opacity-70" />
          <Navbar />
          <main id="main-content" className="flex-1">
            {children}
          </main>
          <LazyBookingAssistant />
          <footer className="no-print border-t border-white/10 bg-[#050508] py-10 px-6 text-xs text-zinc-500">
            <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 sm:flex-row">
              <div className="flex items-center gap-3">
                <span className="font-serif text-base tracking-[0.25em] text-zinc-200">
                  CINEVA
                </span>
                <span className="text-zinc-600">•</span>
                <span>4K Laser • Dolby Atmos • 35mm Archival</span>
              </div>
              <p className="font-mono text-[11px] text-zinc-600">
                Server-authoritative 10-min seat holds • Stripe Test Mode Webhooks
              </p>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
