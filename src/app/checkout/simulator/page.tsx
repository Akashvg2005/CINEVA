"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, CreditCard, Loader2, ShieldAlert } from "lucide-react";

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
        return;
      }
      router.push(`/tickets/${bookingCode}`);
    } catch {
      setError("Network error while confirming payment.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 pt-32 pb-20">
      <div className="rounded-3xl border border-sky-200 bg-white/65 p-8 backdrop-blur-xl space-y-6">
        <div className="flex items-center gap-3 text-sky-700">
          <ShieldAlert className="h-6 w-6" />
          <span className="font-mono text-xs uppercase tracking-[0.22em]">
            CINEVA Express Checkout
          </span>
        </div>

        <h1 className="font-serif text-3xl font-semibold text-slate-900">
          Confirm Ticket Payment
        </h1>

        <p className="text-sm leading-relaxed text-slate-600">
          Review your booking reference below and confirm to finalize your
          reservation and issue your encrypted QR auditorium pass immediately.
        </p>

        <div className="rounded-2xl border border-slate-900/[0.08] bg-white/75 p-4 font-mono text-xs text-slate-600">
          Booking Reference: <span className="text-slate-900 font-semibold">{bookingCode || "N/A"}</span>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={!bookingCode || loading}
          onClick={handleComplete}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-sky-600 py-3.5 text-sm font-semibold text-white hover:bg-sky-500 transition disabled:opacity-50"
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

        <div className="flex items-center gap-2 text-[11px] text-slate-400">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
          <span>Encrypted checkout • Instant digital ticket confirmation</span>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutSimulatorPage() {
  return (
    <Suspense
      fallback={
        <div className="pt-36 text-center text-sm text-slate-500">
          Loading checkout simulator...
        </div>
      }
    >
      <SimulatorContent />
    </Suspense>
  );
}
