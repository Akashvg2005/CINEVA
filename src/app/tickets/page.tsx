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
    <div className="mx-auto max-w-4xl px-4 pt-28 pb-24 sm:px-6 space-y-8">
      <div className="space-y-1.5">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--accent)]">
          Digital Box Office
        </p>
        <h1 className="font-serif text-4xl font-medium text-[var(--text)] sm:text-5xl">
          My Tickets
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          Retrieve your encrypted QR entry pass using a booking code or sign in
          to view your reservation history.
        </p>
      </div>

      <form
        onSubmit={handleLookup}
        className="cineva-panel flex flex-col sm:flex-row gap-3 rounded-2xl p-4"
      >
        <div className="cineva-input-wrap relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
          <input
            type="text"
            value={lookupCode}
            onChange={(e) => setLookupCode(e.target.value)}
            placeholder="Enter booking code (e.g. CNV-A1B2C3)"
            className="cineva-input w-full rounded-[14px] pl-10 pr-4 py-3 text-sm font-mono"
          />
        </div>
        <button type="submit" className="cineva-btn-primary px-6 py-3 text-xs">
          Find Pass
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </form>

      {session?.user ? (
        <div className="space-y-4">
          <h2 className="font-serif text-2xl font-medium text-[var(--text)]">
            Passes for {session.user.name}
          </h2>
          {loading ? (
            <div className="space-y-3">
              <div className="cineva-skeleton h-28 rounded-2xl" />
              <div className="cineva-skeleton h-28 rounded-2xl" />
            </div>
          ) : bookings.length === 0 ? (
            <div className="cineva-panel rounded-2xl p-10 text-center text-sm text-[var(--text-muted)] space-y-2">
              <Ticket className="mx-auto h-7 w-7 text-[var(--text-muted)]" />
              <p>No bookings on your account yet.</p>
              <Link
                href="/"
                className="inline-block text-xs font-medium text-[var(--accent)] hover:underline"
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
                  className="cineva-panel group flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl p-4 transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--accent)]"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <img
                      src={b.show.movie.posterUrl}
                      alt={b.show.movie.title}
                      className="h-24 w-16 shrink-0 rounded-xl object-cover bg-[var(--surface-1)]"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-[var(--accent)]">
                          {b.bookingCode}
                        </span>
                        <span className="rounded-full border border-[#6dbe8a]/35 bg-[#6dbe8a]/15 px-2 py-0.5 text-[10px] font-mono text-[#6dbe8a]">
                          {b.status}
                        </span>
                        <span className="rounded-full border border-[var(--hairline)] px-2 py-0.5 text-[10px] font-mono text-[var(--text-muted)]">
                          {b.show.format}
                        </span>
                      </div>
                      <h3 className="font-serif text-xl font-medium text-[var(--text)] truncate">
                        {b.show.movie.title}
                      </h3>
                      <p className="text-xs text-[var(--text-muted)]">
                        {b.show.screen.cinema.name} ·{" "}
                        {formatShowDate(b.show.startTime)} at{" "}
                        {formatShowTime(b.show.startTime)}
                      </p>
                      <p className="text-[11px] font-mono text-[var(--text)]">
                        Seats: {b.bookingSeats.map((s) => s.seat.seatCode).join(", ")}
                      </p>
                    </div>
                  </div>
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 border-t border-[var(--hairline)] pt-3 sm:border-t-0 sm:pt-0 sm:border-l sm:pl-5">
                    <div className="font-mono text-lg font-medium text-[var(--text)] tabular-nums">
                      {formatCents(b.totalAmountCents)}
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)]">
                      <QrCode className="h-3.5 w-3.5" /> View QR Pass
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="cineva-panel rounded-2xl p-6 text-sm text-[var(--text-muted)] flex items-center justify-between flex-wrap gap-3">
          <span>Sign in to view all tickets booked with your CINEVA account.</span>
          <Link href="/auth/signin" className="cineva-btn-primary px-5 py-2 text-xs">
            Sign In
          </Link>
        </div>
      )}
    </div>
  );
}
