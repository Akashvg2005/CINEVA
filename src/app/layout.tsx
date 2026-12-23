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

// Apply saved theme before first paint to eliminate flash
const themeInitScript = `
(function(){
  try {
    var t = localStorage.getItem('cineva_theme');
    if (t !== 'storm' && t !== 'sky' && t !== 'honeydew') {
      t = window.matchMedia('(prefers-color-scheme: light)').matches ? 'sky' : 'storm';
    }
    document.documentElement.dataset.theme = t;
  } catch (e) {
    document.documentElement.dataset.theme = 'storm';
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="storm"
      className={`h-full antialiased ${fraunces.variable} ${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full bg-[var(--ink)] text-[var(--text)] flex flex-col selection:bg-[var(--accent)]/30 selection:text-[var(--text)]">
        <Providers>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-[var(--accent)] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[var(--accent-ink)]"
          >
            Skip to main content
          </a>
          <AnimatedCinemaBg />
          <Navbar />
          <main id="main-content" className="relative z-10 flex-1">
            {children}
          </main>
          <LazyBookingAssistant />
          <footer className="no-print relative z-10 border-t border-[var(--hairline)] bg-[var(--surface-1-glass)] backdrop-blur-lg px-6 py-10 text-xs text-[var(--text-muted)]">
            <div className="mx-auto flex max-w-7xl flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center gap-3">
                  <span className="font-serif text-xl font-medium tracking-[0.26em] text-[var(--text)]">
                    CINEVA
                  </span>
                  <span
                    className="h-3 w-px"
                    style={{ backgroundColor: "var(--accent)" }}
                  />
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em]">
                    Cinema House
                  </span>
                </div>
                <p className="text-xs opacity-80">
                  4K Laser Projection · Dolby Atmos · 35mm Archival Screenings
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium">
                <Link href="/" className="hover:text-[var(--accent)] transition-colors">
                  Now Showing
                </Link>
                <Link href="/tickets" className="hover:text-[var(--accent)] transition-colors">
                  My Tickets
                </Link>
                <Link href="/theater" className="hover:text-[var(--accent)] transition-colors">
                  Theater Portal
                </Link>
                <Link href="/admin" className="hover:text-[var(--accent)] transition-colors">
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
