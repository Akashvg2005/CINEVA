"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowRight, Search, Ticket } from "lucide-react";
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
        <p className="font-mono text-xs uppercase tracking-[0.25em] text-amber-300">
          Digital Box Office
        </p>
        <h1 className="font-serif text-4xl font-semibold text-white">
          My Tickets
        </h1>
      </div>

      {/* Booking Code Lookup */}
      <form
        onSubmit={handleLookup}
        className="flex flex-col sm:flex-row gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
          <input
            type="text"
            value={lookupCode}
            onChange={(e) => setLookupCode(e.target.value)}
            placeholder="Enter booking code (e.g. CNV-A1B2C3)"
            className="w-full rounded-xl border border-white/15 bg-black/50 pl-10 pr-4 py-2.5 text-sm font-mono text-white placeholder:text-zinc-600 focus:border-white/40 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-2.5 text-xs font-semibold text-black hover:bg-zinc-200 transition"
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
            <p className="text-sm text-zinc-400">Loading passes...</p>
          ) : bookings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-zinc-400">
              No bookings on your account yet.{" "}
              <Link href="/" className="text-amber-300 underline">
                Explore films
              </Link>
              .
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {bookings.map((b) => (
                <Link
                  key={b.id}
                  href={`/tickets/${b.bookingCode}`}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4 hover:border-white/30 transition"
                >
                  <div className="flex items-center gap-4">
                    <img
                      src={b.show.movie.posterUrl}
                      alt={b.show.movie.title}
                      className="h-20 w-14 rounded-lg object-cover"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-amber-300">
                          {b.bookingCode}
                        </span>
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-mono text-zinc-300">
                          {b.status}
                        </span>
                      </div>
                      <h3 className="font-serif text-xl text-white">
                        {b.show.movie.title}
                      </h3>
                      <p className="text-xs text-zinc-400">
                        {b.show.screen.cinema.name} •{" "}
                        {formatShowDate(b.show.startTime)} at{" "}
                        {formatShowTime(b.show.startTime)} • Seats:{" "}
                        {b.bookingSeats.map((s) => s.seat.seatCode).join(", ")}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-sm font-semibold text-white">
                      {formatCents(b.totalAmountCents)}
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs text-zinc-400 mt-1">
                      <Ticket className="h-3.5 w-3.5" /> View QR
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 text-sm text-zinc-400 flex items-center justify-between flex-wrap gap-3">
          <span>Sign in to view all tickets booked with your CINEVA account.</span>
          <Link
            href="/auth/signin"
            className="rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-white hover:bg-white/20 transition"
          >
            Sign In
          </Link>
        </div>
      )}
    </div>
  );
}
