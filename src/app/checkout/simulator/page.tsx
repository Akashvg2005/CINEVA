"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, CreditCard, Loader2, ShieldCheck } from "lucide-react";

function SimulatorContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const bookingCode = searchParams.get("bookingCode") ?? "";
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleComplete = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/checkout/simulator-complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to complete checkout.");
        setLoading(false);
        return;
      }
      router.push(`/tickets/${bookingCode}`);
    } catch {
      setError("Network error while confirming payment.");
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 pt-28 pb-20 space-y-6">
      {/* Calm morphing checkout step indicator */}
      <div className="flex items-center justify-between rounded-full border border-white/[0.08] bg-[#0e0e13]/90 p-1.5 text-[11px] font-mono uppercase tracking-[0.1em]">
        <span className="px-3.5 py-1.5 text-[#a39e95]">1 · Seats</span>
        <span className="rounded-full bg-[var(--cineva-accent)] px-4 py-1.5 font-semibold text-[#07070a]">
          2 · Payment
        </span>
        <span className="px-3.5 py-1.5 text-[#7c776f]">3 · Pass</span>
      </div>

      <div className="cineva-panel rounded-3xl p-8 space-y-6">
        <div className="flex items-center gap-2.5 text-[#e8b86d]">
          <ShieldCheck className="h-5 w-5" />
          <span className="font-mono text-[10px] uppercase tracking-[0.2em]">
            CINEVA Express Checkout
          </span>
        </div>

        <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#f3eee6]">
          Confirm Ticket Payment
        </h1>

        <p className="text-sm leading-relaxed text-[#a39e95]">
          Review your booking reference below and confirm to finalize your
          reservation and issue your encrypted QR auditorium pass immediately.
        </p>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0b0b10] p-4 font-mono text-xs text-[#a39e95] flex items-center justify-between">
          <span>Booking Reference</span>
          <span className="text-[#f3eee6] font-semibold">
            {bookingCode || "N/A"}
          </span>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={!bookingCode || loading}
          onClick={handleComplete}
          className="cineva-btn-primary w-full py-3.5 text-sm disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Confirming Reservation...
            </>
          ) : (
            <>
              <CreditCard className="h-4 w-4" />
              Confirm &amp; Issue Ticket
            </>
          )}
        </button>

        <div className="flex items-center gap-2 text-[11px] text-[#7c776f]">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
          <span>Encrypted checkout · Instant digital ticket confirmation</span>
        </div>
      </div>

      {/* Calm fade-to-black confirmation veil */}
      {loading && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#07070a]/90 backdrop-blur-sm space-y-4">
          <Loader2
            className="h-8 w-8 animate-spin"
            style={{ color: "var(--cineva-accent)" }}
          />
          <p className="font-serif text-xl text-[#f3eee6]">
            Preparing your screening pass...
          </p>
        </div>
      )}
    </div>
  );
}

export default function CheckoutSimulatorPage() {
  return (
    <Suspense
      fallback={
        <div className="pt-36 text-center text-sm text-[#a39e95]">
          Loading checkout...
        </div>
      }
    >
      <SimulatorContent />
    </Suspense>
  );
}
