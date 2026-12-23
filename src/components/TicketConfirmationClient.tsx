"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Download,
  Film,
  Loader2,
  MapPin,
  Printer,
  Sparkles,
} from "lucide-react";
import { formatCents, formatShowDate, formatShowTime } from "@/lib/format";

interface BookingResponse {
  booking: {
    id: string;
    bookingCode: string;
    status: "PENDING" | "CONFIRMED" | "CANCELLED" | "EXPIRED";
    totalAmountCents: number;
    customerName: string | null;
    customerEmail: string | null;
    show: {
      id: string;
      startTime: string;
      format: string;
      language: string;
      movie: {
        title: string;
        slug: string;
        posterUrl: string;
        accentColor: string;
        secondaryColor: string;
        rating: string;
      };
      screen: {
        name: string;
        cinema: {
          name: string;
          city: string;
          address: string;
        };
      };
    };
    bookingSeats: Array<{
      id: string;
      priceCents: number;
      seat: {
        seatCode: string;
        tier: string;
      };
    }>;
  };
  qrDataUrl: string | null;
}

export function TicketConfirmationClient({
  bookingCode,
}: {
  bookingCode: string;
}) {
  const [data, setData] = useState<BookingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchBooking = useCallback(async () => {
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(bookingCode)}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        setError("Ticket not found.");
        setLoading(false);
        return;
      }
      const json: BookingResponse = await res.json();
      setData(json);
      setLoading(false);
    } catch {
      setError("Failed to fetch ticket details.");
      setLoading(false);
    }
  }, [bookingCode]);

  useEffect(() => {
    const id = setTimeout(() => {
      void fetchBooking();
    }, 0);
    return () => clearTimeout(id);
  }, [fetchBooking]);

  // Poll briefly if webhook confirmation is still arriving
  useEffect(() => {
    if (!data || data.booking.status !== "PENDING") return;
    const timer = setInterval(fetchBooking, 2000);
    return () => clearInterval(timer);
  }, [data, fetchBooking]);

  const handleDownloadTicket = async () => {
    if (!data || !data.qrDataUrl) return;
    const { booking, qrDataUrl } = data;
    const accent = booking.show.movie.accentColor;

    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 620;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Background
    ctx.fillStyle = "#08080D";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Accent strip
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 18, canvas.height);

    // Border
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 24, canvas.width - 56, canvas.height - 48);

    // Perforated tear line
    ctx.setLineDash([8, 10]);
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.beginPath();
    ctx.moveTo(820, 32);
    ctx.lineTo(820, canvas.height - 32);
    ctx.stroke();
    ctx.setLineDash([]);

    // Left Section Text
    ctx.fillStyle = accent;
    ctx.font = "bold 20px monospace";
    ctx.fillText("CINEVA ADMIT ONE • VERIFIED PASS", 70, 82);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 46px Georgia, serif";
    ctx.fillText(booking.show.movie.title, 70, 150);

    ctx.fillStyle = "#A1A1AA";
    ctx.font = "22px sans-serif";
    ctx.fillText(
      `${booking.show.screen.cinema.name} — ${booking.show.screen.name}`,
      70,
      205
    );
    ctx.fillText(
      `${formatShowDate(booking.show.startTime)} at ${formatShowTime(booking.show.startTime)} • ${booking.show.format} (${booking.show.language})`,
      70,
      242
    );

    ctx.fillStyle = "#71717A";
    ctx.font = "16px monospace";
    ctx.fillText("SEATS", 70, 318);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 32px monospace";
    ctx.fillText(
      booking.bookingSeats.map((bs) => bs.seat.seatCode).join("  "),
      70,
      362
    );

    ctx.fillStyle = "#71717A";
    ctx.font = "16px monospace";
    ctx.fillText("GUEST", 70, 430);
    ctx.fillStyle = "#E4E4E7";
    ctx.font = "22px sans-serif";
    ctx.fillText(booking.customerName || "CINEVA Guest", 70, 464);

    ctx.fillStyle = "#71717A";
    ctx.font = "16px monospace";
    ctx.fillText("TOTAL PAID", 460, 430);
    ctx.fillStyle = accent;
    ctx.font = "bold 26px monospace";
    ctx.fillText(formatCents(booking.totalAmountCents), 460, 464);

    ctx.fillStyle = "#71717A";
    ctx.font = "16px monospace";
    ctx.fillText(`BOOKING CODE: ${booking.bookingCode}`, 70, 540);

    // Draw QR image on stub
    const qrImg = new Image();
    qrImg.onload = () => {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(880, 120, 260, 260);
      ctx.drawImage(qrImg, 890, 130, 240, 240);

      ctx.fillStyle = "#E4E4E7";
      ctx.font = "bold 18px monospace";
      ctx.textAlign = "center";
      ctx.fillText(booking.bookingCode, 1010, 425);
      ctx.fillStyle = "#71717A";
      ctx.font = "14px sans-serif";
      ctx.fillText("Scan at auditorium doors", 1010, 455);

      const link = document.createElement("a");
      link.download = `CINEVA-${booking.bookingCode}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    };
    qrImg.src = qrDataUrl;
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 pt-36 text-center space-y-4">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-400" />
        <p className="text-sm text-zinc-400">Loading your digital ticket...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-xl px-4 pt-36 text-center space-y-4">
        <h1 className="font-serif text-3xl text-white">Ticket Unavailable</h1>
        <p className="text-sm text-zinc-400">{error || "Could not load ticket."}</p>
        <Link
          href="/"
          className="inline-block rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-black"
        >
          Return Home
        </Link>
      </div>
    );
  }

  const { booking, qrDataUrl } = data;
  const accent = booking.show.movie.accentColor;

  if (booking.status === "PENDING") {
    return (
      <div className="mx-auto max-w-xl px-4 pt-36 pb-20 text-center space-y-5">
        <Loader2 className="mx-auto h-9 w-9 animate-spin text-amber-400" />
        <h1 className="font-serif text-3xl text-white">
          Confirming Your Payment
        </h1>
        <p className="text-sm text-zinc-400">
          Your booking <span className="font-mono text-white">{booking.bookingCode}</span> is being verified. Your pass will appear here automatically.
        </p>
      </div>
    );
  }

  if (booking.status !== "CONFIRMED") {
    return (
      <div className="mx-auto max-w-xl px-4 pt-36 pb-20 text-center space-y-4">
        <h1 className="font-serif text-3xl text-white">
          Booking {booking.status}
        </h1>
        <p className="text-sm text-zinc-400">
          This reservation is no longer active.
        </p>
        <Link
          href="/"
          className="inline-block rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-black"
        >
          Browse Films
        </Link>
      </div>
    );
  }

  const handleStubPointerMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = e.currentTarget.querySelector<HTMLDivElement>("[data-holo-sheen]");
    if (!el) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;
    el.style.opacity = "1";
    el.style.background = `radial-gradient(360px circle at ${px.toFixed(1)}% ${py.toFixed(1)}%, rgba(255,255,255,0.16), color-mix(in srgb, ${accent} 14%, transparent) 38%, transparent 70%)`;
  };

  const handleStubPointerLeave = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = e.currentTarget.querySelector<HTMLDivElement>("[data-holo-sheen]");
    if (el) el.style.opacity = "0";
  };

  return (
    <div className="mx-auto max-w-4xl px-4 pt-28 pb-24 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="space-y-8"
      >
        {/* Title-card Entrance */}
        <div className="no-print flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#6dbe8a]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Payment Verified · Confirmed
            </div>
            <h1
              className="font-serif font-medium tracking-[-0.025em] text-[var(--text)] leading-none"
              style={{ fontSize: "clamp(40px, 6vw, 64px)" }}
            >
              You&apos;re in.
            </h1>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleDownloadTicket}
              className="cineva-btn-primary px-5 py-2.5 text-xs"
            >
              <Download className="h-4 w-4" />
              Download Ticket (PNG)
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="cineva-btn-glass px-5 py-2.5 text-xs"
            >
              <Printer className="h-4 w-4" />
              Print
            </button>
          </div>
        </div>

        {/* Perforated Glass Ticket Stub with Flip-In & Holographic Sheen */}
        <motion.div
          initial={{ opacity: 0, rotateX: -14, y: 20, scale: 0.97 }}
          animate={{ opacity: 1, rotateX: 0, y: 0, scale: 1 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          onMouseMove={handleStubPointerMove}
          onMouseLeave={handleStubPointerLeave}
          className="cineva-stage relative grid grid-cols-1 overflow-hidden rounded-3xl border md:grid-cols-[1fr_280px]"
          style={{
            borderColor: `${accent}44`,
            boxShadow: `0 30px 80px -24px ${accent}38`,
            perspective: "1200px",
          }}
        >
          {/* Holographic Sheen */}
          <div
            data-holo-sheen
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 opacity-0 transition-opacity duration-200"
          />

          {/* Left Ticket Body */}
          <div className="relative p-7 sm:p-9 space-y-6">
            <div
              className="absolute inset-y-0 left-0 w-1.5"
              style={{ backgroundColor: accent }}
            />

            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.22em] text-[#a39e95]">
                  <Sparkles className="h-3.5 w-3.5" style={{ color: accent }} />
                  CINEVA Official Admit
                </span>
                <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#f3eee6]">
                  {booking.show.movie.title}
                </h2>
              </div>
              <img
                src={booking.show.movie.posterUrl}
                alt={booking.show.movie.title}
                className="h-24 w-16 rounded-xl object-cover border border-white/10 shrink-0"
              />
            </div>

            <div className="grid grid-cols-2 gap-5 text-sm sm:grid-cols-3">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#7c776f]">
                  Date &amp; Time
                </div>
                <div className="mt-1 font-medium text-[#f3eee6]">
                  {formatShowDate(booking.show.startTime)}
                </div>
                <div className="font-mono text-[#a39e95]">
                  {formatShowTime(booking.show.startTime)}
                </div>
              </div>

              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#7c776f]">
                  Cinema &amp; Screen
                </div>
                <div className="mt-1 font-medium text-[#f3eee6]">
                  {booking.show.screen.cinema.name}
                </div>
                <div className="text-xs text-[#a39e95]">
                  {booking.show.screen.name}
                </div>
              </div>

              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#7c776f]">
                  Format
                </div>
                <div className="mt-1 font-medium text-[#f3eee6]">
                  {booking.show.format}
                </div>
                <div className="text-xs text-[#a39e95]">
                  {booking.show.language}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0b0b10]/80 p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#7c776f]">
                  Reserved Seats
                </div>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {booking.bookingSeats.map((bs) => (
                    <span
                      key={bs.id}
                      className="rounded-md px-2.5 py-1 font-mono text-sm font-bold text-[#07070a]"
                      style={{ backgroundColor: accent }}
                    >
                      {bs.seat.seatCode}
                    </span>
                  ))}
                </div>
              </div>

              <div className="text-right">
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#7c776f]">
                  Total Paid
                </div>
                <div className="mt-1 font-mono text-xl font-semibold text-[#f3eee6] tabular-nums">
                  {formatCents(booking.totalAmountCents)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#a39e95]">
              <span className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" style={{ color: accent }} />
                {booking.show.screen.cinema.address}
              </span>
              <span className="font-mono">
                Guest: {booking.customerName || "CINEVA Guest"}
              </span>
            </div>
          </div>

          {/* Right QR Code Stub — delayed fade-in after stub lands */}
          <div className="flex flex-col items-center justify-center border-t border-dashed border-white/15 bg-[#09090d]/70 p-7 text-center md:border-t-0 md:border-l">
            {qrDataUrl && (
              <motion.div
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="rounded-2xl bg-[#f3eee6] p-3 shadow-lg"
              >
                <img
                  src={qrDataUrl}
                  alt={`QR Code for ${booking.bookingCode}`}
                  className="h-40 w-40"
                />
              </motion.div>
            )}
            <div className="mt-4 font-mono text-lg font-semibold tracking-wider text-[#f3eee6]">
              {booking.bookingCode}
            </div>
            <p className="mt-1 text-[11px] text-[#a39e95]">
              Present this QR code at the auditorium entrance
            </p>
          </div>
        </motion.div>

        <div className="no-print flex justify-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
          >
            <Film className="h-3.5 w-3.5" />
            Book Another Screening
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
