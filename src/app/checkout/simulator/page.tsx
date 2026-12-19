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
        setError(data.error || "Failed to simulate Stripe webhook.");
        return;
      }
      router.push(`/tickets/${bookingCode}`);
    } catch {
      setError("Network error while dispatching signed webhook.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 pt-32 pb-20">
      <div className="rounded-3xl border border-amber-400/30 bg-white/[0.03] p-8 backdrop-blur-xl space-y-6">
        <div className="flex items-center gap-3 text-amber-300">
          <ShieldAlert className="h-6 w-6" />
          <span className="font-mono text-xs uppercase tracking-[0.22em]">
            Stripe Test-Mode Webhook Simulator
          </span>
        </div>

        <h1 className="font-serif text-3xl font-semibold text-white">
          Confirm Test Payment
        </h1>

        <p className="text-sm leading-relaxed text-zinc-300">
          Real Stripe API keys (<code className="font-mono text-amber-200">STRIPE_SECRET_KEY</code>) are not configured in this environment, so{" "}
          <code className="font-mono text-amber-200">ENABLE_STRIPE_TEST_SIMULATOR</code> is active.
          Clicking below generates a cryptographically signed{" "}
          <code className="font-mono text-zinc-200">checkout.session.completed</code> payload and delivers it through{" "}
          <code className="font-mono text-zinc-200">processStripeWebhook</code>—no card data is collected or stored.
        </p>

        <div className="rounded-2xl border border-white/10 bg-black/50 p-4 font-mono text-xs text-zinc-300">
          Booking Reference: <span className="text-white font-semibold">{bookingCode || "N/A"}</span>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={!bookingCode || loading}
          onClick={handleComplete}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-amber-400 py-3.5 text-sm font-semibold text-black hover:bg-amber-300 transition disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Signing & Verifying Webhook...
            </>
          ) : (
            <>
              <CreditCard className="h-4 w-4" />
              Simulate Verified Stripe Payment
            </>
          )}
        </button>

        <div className="flex items-center gap-2 text-[11px] text-zinc-500">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
          <span>Confirmed exclusively via signature-verified idempotent webhook handler</span>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutSimulatorPage() {
  return (
    <Suspense
      fallback={
        <div className="pt-36 text-center text-sm text-zinc-400">
          Loading checkout simulator...
        </div>
      }
    >
      <SimulatorContent />
    </Suspense>
  );
}
