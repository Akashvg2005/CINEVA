"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowRight, QrCode, Search, Ticket } from "lucide-react";
import { formatCents, formatShowDate, formatShowTime } from "@/lib/format";

interface UserBooking {
  id: string;
  bookingCode: string;
  status: string;
  totalAmountCents: number;
  show: {
    startTime: string;
    format: string;
    movie: {
      title: string;
      posterUrl: string;
      accentColor: string;
    };
    screen: {
      name: string;
      cinema: { name: string };
    };
  };
  bookingSeats: Array<{ seat: { seatCode: string } }>;
}

export default function TicketsIndexPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const [lookupCode, setLookupCode] = useState("");
  const [bookings, setBookings] = useState<UserBooking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/bookings")
      .then((r) => r.json())
      .then((d) => setBookings(d.bookings ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [session?.user?.id]);

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = lookupCode.trim().toUpperCase();
    if (cleaned) {
      router.push(`/tickets/${encodeURIComponent(cleaned)}`);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 pt-28 pb-24 sm:px-6 space-y-10">
      <div className="space-y-2">
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-amber-300">
          Digital Box Office
        </p>
        <h1 className="font-serif text-4xl font-semibold text-white sm:text-5xl">
          My Tickets
        </h1>
        <p className="text-xs text-zinc-400">
          Retrieve your encrypted QR entry pass using a booking code or sign in
          to view your full reservation history.
        </p>
      </div>

      {/* Booking Code Lookup */}
      <form
        onSubmit={handleLookup}
        className="cineva-panel flex flex-col sm:flex-row gap-3 rounded-3xl p-5"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
          <input
            type="text"
            value={lookupCode}
            onChange={(e) => setLookupCode(e.target.value)}
            placeholder="Enter booking code (e.g. CNV-A1B2C3)"
            className="cineva-input w-full rounded-2xl pl-10 pr-4 py-3 text-sm font-mono"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-amber-400 px-6 py-3 text-xs font-semibold text-black hover:bg-amber-300 transition"
        >
          Find Pass
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </form>

      {/* Signed-in User Bookings */}
      {session?.user ? (
        <div className="space-y-4">
          <h2 className="font-serif text-2xl text-white">
            Passes for {session.user.name}
          </h2>
          {loading ? (
            <div className="space-y-3 animate-pulse">
              <div className="h-28 rounded-2xl bg-white/[0.04]" />
              <div className="h-28 rounded-2xl bg-white/[0.04]" />
            </div>
          ) : bookings.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-white/15 p-10 text-center text-sm text-zinc-400 space-y-2">
              <Ticket className="mx-auto h-7 w-7 text-zinc-600" />
              <p>No bookings on your account yet.</p>
              <Link
                href="/"
                className="inline-block text-xs font-semibold text-amber-300 hover:underline"
              >
                Explore screenings →
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {bookings.map((b) => (
                <Link
                  key={b.id}
                  href={`/tickets/${b.bookingCode}`}
                  className="cineva-panel group flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl p-4 transition hover:border-white/25"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <img
                      src={b.show.movie.posterUrl}
                      alt={b.show.movie.title}
                      className="h-24 w-16 shrink-0 rounded-xl object-cover bg-zinc-950"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-amber-300">
                          {b.bookingCode}
                        </span>
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-mono text-zinc-300">
                          {b.status}
                        </span>
                        <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-mono text-zinc-400">
                          {b.show.format}
                        </span>
                      </div>
                      <h3 className="font-serif text-xl font-semibold text-white truncate">
                        {b.show.movie.title}
                      </h3>
                      <p className="text-xs text-zinc-400">
                        {b.show.screen.cinema.name} ·{" "}
                        {formatShowDate(b.show.startTime)} at{" "}
                        {formatShowTime(b.show.startTime)}
                      </p>
                      <p className="text-[11px] font-mono text-zinc-300">
                        Seats: {b.bookingSeats.map((s) => s.seat.seatCode).join(", ")}
                      </p>
                    </div>
                  </div>
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 border-t border-white/[0.08] pt-3 sm:border-t-0 sm:pt-0 sm:border-l sm:pl-5">
                    <div className="font-mono text-lg font-semibold text-white">
                      {formatCents(b.totalAmountCents)}
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300 group-hover:translate-x-0.5 transition-transform">
                      <QrCode className="h-3.5 w-3.5" /> View QR Pass
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="cineva-panel rounded-3xl p-6 text-sm text-zinc-400 flex items-center justify-between flex-wrap gap-3">
          <span>Sign in to view all tickets booked with your CINEVA account.</span>
          <Link
            href="/auth/signin"
            className="rounded-full bg-white px-5 py-2 text-xs font-semibold text-black hover:bg-amber-300 transition"
          >
            Sign In
          </Link>
        </div>
      )}
    </div>
  );
}
