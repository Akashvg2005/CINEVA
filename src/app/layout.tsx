import type { Metadata } from "next";
import Link from "next/link";
import { Fraunces, Inter, JetBrains_Mono } from "next/font/google";
import { Providers } from "@/components/Providers";
import { Navbar } from "@/components/Navbar";
import { AnimatedCinemaBg } from "@/components/AnimatedCinemaBg";
import { LazyBookingAssistant } from "@/components/LazyBookingAssistant";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-fraunces",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CINEVA — Private Screening Room & Digital Box Office",
  description:
    "Curated theatrical screenings, official trailers, IMDb insights, and interactive 3D auditorium seat booking.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`dark h-full antialiased ${fraunces.variable} ${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-full bg-[#07070a] text-[#f3eee6] flex flex-col selection:bg-[#e8b86d]/30 selection:text-[#f3eee6]">
        <Providers>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-[var(--cineva-accent)] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[#07070a]"
          >
            Skip to main content
          </a>
          <AnimatedCinemaBg />
          <Navbar />
          <main id="main-content" className="relative z-10 flex-1">
            {children}
          </main>
          <LazyBookingAssistant />
          <footer className="no-print relative z-10 border-t border-white/[0.08] bg-[#07070a]/80 px-6 py-12 text-xs text-[#a39e95]">
            <div className="mx-auto flex max-w-7xl flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <span className="font-serif text-xl font-medium tracking-[0.26em] text-[#f3eee6]">
                    CINEVA
                  </span>
                  <span
                    className="h-3 w-px"
                    style={{ backgroundColor: "var(--cineva-accent)" }}
                  />
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#a39e95]">
                    Private Screening Room
                  </span>
                </div>
                <p className="text-xs text-[#7c776f]">
                  4K Laser Projection · Dolby Atmos · 35mm Archival Screenings
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[#a39e95]">
                <Link href="/" className="hover:text-[#f3eee6] transition-colors">
                  Now Showing
                </Link>
                <Link href="/tickets" className="hover:text-[#f3eee6] transition-colors">
                  My Tickets
                </Link>
                <Link href="/theater" className="hover:text-[#f3eee6] transition-colors">
                  Theater Portal
                </Link>
                <Link href="/admin" className="hover:text-[#f3eee6] transition-colors">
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
