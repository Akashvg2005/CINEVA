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
          Awaiting Stripe Webhook Confirmation
        </h1>
        <p className="text-sm text-zinc-400">
          Your booking <span className="font-mono text-white">{booking.bookingCode}</span> is pending payment verification from Stripe. This page refreshes automatically.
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

  return (
    <div className="mx-auto max-w-4xl px-4 pt-28 pb-24 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="space-y-8"
      >
        {/* Confirmation Header */}
        <div className="no-print flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs font-mono text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Payment Verified • Booking Confirmed
            </div>
            <h1 className="font-serif text-4xl font-semibold text-white">
              Your Cinema Pass
            </h1>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleDownloadTicket}
              className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-black transition hover:brightness-110"
              style={{ backgroundColor: accent }}
            >
              <Download className="h-4 w-4" />
              Download Ticket (PNG)
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 py-2.5 text-xs font-medium text-white hover:bg-white/10 transition"
            >
              <Printer className="h-4 w-4" />
              Print
            </button>
          </div>
        </div>

        {/* Perforated Digital Ticket Stub */}
        <div
          className="relative grid grid-cols-1 overflow-hidden rounded-3xl border bg-[#0B0B11] shadow-2xl md:grid-cols-[1fr_280px]"
          style={{
            borderColor: `${accent}55`,
            boxShadow: `0 30px 90px -20px ${accent}44`,
          }}
        >
          {/* Left Ticket Body */}
          <div className="relative p-7 sm:p-9 space-y-6">
            <div
              className="absolute inset-y-0 left-0 w-2"
              style={{ backgroundColor: accent }}
            />

            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <span className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.25em] text-zinc-400">
                  <Sparkles className="h-3.5 w-3.5" style={{ color: accent }} />
                  CINEVA Official Admit
                </span>
                <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-white">
                  {booking.show.movie.title}
                </h2>
              </div>
              <img
                src={booking.show.movie.posterUrl}
                alt={booking.show.movie.title}
                className="h-24 w-16 rounded-lg object-cover border border-white/15 shrink-0"
              />
            </div>

            <div className="grid grid-cols-2 gap-5 text-sm sm:grid-cols-3">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Date & Time
                </div>
                <div className="mt-1 font-medium text-white">
                  {formatShowDate(booking.show.startTime)}
                </div>
                <div className="font-mono text-zinc-300">
                  {formatShowTime(booking.show.startTime)}
                </div>
              </div>

              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Cinema & Screen
                </div>
                <div className="mt-1 font-medium text-white">
                  {booking.show.screen.cinema.name}
                </div>
                <div className="text-xs text-zinc-400">
                  {booking.show.screen.name}
                </div>
              </div>

              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Format
                </div>
                <div className="mt-1 font-medium text-white">
                  {booking.show.format}
                </div>
                <div className="text-xs text-zinc-400">
                  {booking.show.language}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/40 p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Reserved Seats
                </div>
                <div className="mt-1 flex flex-wrap gap-2">
                  {booking.bookingSeats.map((bs) => (
                    <span
                      key={bs.id}
                      className="rounded-md px-2.5 py-1 font-mono text-sm font-bold text-black"
                      style={{ backgroundColor: accent }}
                    >
                      {bs.seat.seatCode}
                    </span>
                  ))}
                </div>
              </div>

              <div className="text-right">
                <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Total Paid
                </div>
                <div className="mt-1 font-mono text-xl font-bold text-white">
                  {formatCents(booking.totalAmountCents)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
              <span className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" style={{ color: accent }} />
                {booking.show.screen.cinema.address}
              </span>
              <span className="font-mono">
                Guest: {booking.customerName || "CINEVA Guest"}
              </span>
            </div>
          </div>

          {/* Right QR Code Stub */}
          <div className="flex flex-col items-center justify-center border-t border-dashed border-white/20 bg-white/[0.02] p-7 text-center md:border-t-0 md:border-l">
            {qrDataUrl && (
              <div className="rounded-2xl bg-white p-3 shadow-lg">
                <img
                  src={qrDataUrl}
                  alt={`QR Code for ${booking.bookingCode}`}
                  className="h-40 w-40"
                />
              </div>
            )}
            <div className="mt-4 font-mono text-lg font-bold tracking-wider text-white">
              {booking.bookingCode}
            </div>
            <p className="mt-1 text-[11px] text-zinc-400">
              Present this QR code at the auditorium entrance
            </p>
          </div>
        </div>

        <div className="no-print flex justify-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs text-zinc-400 hover:text-white transition"
          >
            <Film className="h-3.5 w-3.5" />
            Book Another Screening
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
