"use client";

import { useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Clapperboard,
  Film,
  Loader2,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";

export default function SignInPage() {
  const router = useRouter();
  const { update } = useSession();
  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [accountType, setAccountType] = useState<"USER" | "THEATER_OWNER">("USER");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Theater Owner registration fields
  const [theaterName, setTheaterName] = useState("");
  const [theaterCity, setTheaterCity] = useState("");
  const [theaterAddress, setTheaterAddress] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (mode === "register") {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            email,
            password,
            accountType,
            ...(accountType === "THEATER_OWNER"
              ? { theaterName, theaterCity, theaterAddress }
              : {}),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Could not create account.");
          setLoading(false);
          return;
        }
      }

      const normalizedEmail = email.trim().toLowerCase();
      const result = await signIn("credentials", {
        email: normalizedEmail,
        password,
        redirect: false,
      });

      if (!result || result.error || result.ok === false) {
        setError(
          result?.error === "Configuration"
            ? "Sign-in service is temporarily unavailable."
            : "Invalid email or password."
        );
        setLoading(false);
        return;
      }

      await update();
      if (
        (mode === "register" && accountType === "THEATER_OWNER") ||
        normalizedEmail === "owner@cineva.film"
      ) {
        router.push("/theater");
      } else if (normalizedEmail === "admin@cineva.film") {
        router.push("/admin");
      } else {
        router.push("/");
      }
      router.refresh();
    } catch {
      setError("Authentication failed.");
      setLoading(false);
    }
  };

  const fillDemo = (targetEmail: string, targetPass: string) => {
    setMode("signin");
    setError(null);
    setEmail(targetEmail);
    setPassword(targetPass);
  };

  return (
    <div className="relative min-h-screen overflow-hidden px-4 pt-28 pb-20 sm:px-6">
      {/* Ambient backdrop lights */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute left-1/4 top-16 h-96 w-96 rounded-full bg-amber-500/10 blur-[140px]" />
        <div className="absolute right-1/4 bottom-20 h-96 w-96 rounded-full bg-sky-500/10 blur-[140px]" />
      </div>

      <div className="mx-auto grid max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-white/10 bg-[#0b0b12]/90 shadow-2xl backdrop-blur-2xl lg:grid-cols-[1.05fr_1fr]">
        {/* Left Editorial Panel */}
        <div className="relative hidden flex-col justify-between overflow-hidden border-r border-white/[0.08] bg-gradient-to-br from-[#17110b] via-[#0d0d16] to-[#08131d] p-10 lg:flex">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/25 bg-amber-400/10 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.25em] text-amber-300">
              <Clapperboard className="h-3.5 w-3.5" />
              CINEVA Access
            </div>
            <h2 className="font-serif text-5xl font-semibold leading-[1.05] text-white">
              Cinema curated for the{" "}
              <span className="italic text-amber-300">big screen.</span>
            </h2>
            <p className="max-w-sm text-sm leading-relaxed text-zinc-400">
              Sign in to manage reservations, access your QR passes, or launch
              and schedule screenings across your theaters and auditoriums.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-10">
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4">
              <Film className="h-4 w-4 text-amber-300 mb-2" />
              <div className="font-mono text-lg font-semibold text-white">4K</div>
              <div className="text-[11px] text-zinc-500">Laser & 35mm</div>
            </div>
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4">
              <Building2 className="h-4 w-4 text-sky-300 mb-2" />
              <div className="font-mono text-lg font-semibold text-white">Multi</div>
              <div className="text-[11px] text-zinc-500">Theater Ops</div>
            </div>
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4">
              <Sparkles className="h-4 w-4 text-emerald-300 mb-2" />
              <div className="font-mono text-lg font-semibold text-white">3D</div>
              <div className="text-[11px] text-zinc-500">Seat Preview</div>
            </div>
          </div>
        </div>

        {/* Right Auth Form */}
        <div className="p-7 sm:p-10 space-y-6">
          <div className="space-y-1.5">
            <h1 className="font-serif text-3xl font-semibold text-white sm:text-4xl">
              {mode === "signin" ? "Welcome Back" : "Create Account"}
            </h1>
            <p className="text-xs text-zinc-400">
              {mode === "signin"
                ? "Choose a quick demo account or enter your credentials."
                : "Join as a moviegoer or register your cinema."}
            </p>
          </div>

          {/* Mode Toggle */}
          <div className="grid grid-cols-2 rounded-xl border border-white/10 bg-black/40 p-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
              }}
              className={`rounded-lg py-2 font-medium transition ${
                mode === "signin"
                  ? "bg-white text-black font-semibold"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`rounded-lg py-2 font-medium transition ${
                mode === "register"
                  ? "bg-white text-black font-semibold"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Register
            </button>
          </div>

          {/* Quick Demo Accounts */}
          {mode === "signin" && (
            <div className="space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
                Quick Demo Fill
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo("demo@cineva.film", "cineva123")}
                  className="flex items-center justify-center gap-1 rounded-xl border border-amber-400/25 bg-amber-400/[0.08] px-2.5 py-2 text-[11px] font-medium text-amber-200 hover:bg-amber-400/15 transition"
                >
                  <Sparkles className="h-3 w-3" />
                  Member
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo("owner@cineva.film", "owner123")}
                  className="flex items-center justify-center gap-1 rounded-xl border border-sky-400/25 bg-sky-400/[0.08] px-2.5 py-2 text-[11px] font-medium text-sky-200 hover:bg-sky-400/15 transition"
                >
                  <Building2 className="h-3 w-3" />
                  Owner
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo("admin@cineva.film", "admin123")}
                  className="flex items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/[0.05] px-2.5 py-2 text-[11px] font-medium text-zinc-200 hover:bg-white/10 transition"
                >
                  <ShieldCheck className="h-3 w-3" />
                  Admin
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAccountType("USER")}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs transition ${
                      accountType === "USER"
                        ? "border-amber-400/70 bg-amber-400/12 text-amber-200 font-semibold"
                        : "border-white/10 bg-black/30 text-zinc-400 hover:text-white"
                    }`}
                  >
                    <User className="h-3.5 w-3.5" />
                    Movie Fan
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccountType("THEATER_OWNER")}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs transition ${
                      accountType === "THEATER_OWNER"
                        ? "border-sky-400/70 bg-sky-400/12 text-sky-200 font-semibold"
                        : "border-white/10 bg-black/30 text-zinc-400 hover:text-white"
                    }`}
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    Theater Owner
                  </button>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-400">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Alex Mercer"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="cineva-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>

                {accountType === "THEATER_OWNER" && (
                  <div className="space-y-2.5 rounded-2xl border border-sky-400/20 bg-sky-400/[0.05] p-3.5">
                    <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-sky-300">
                      First Cinema Setup
                    </div>
                    <input
                      type="text"
                      required
                      placeholder="Theater Name (e.g. Grand Metro Cinema)"
                      value={theaterName}
                      onChange={(e) => setTheaterName(e.target.value)}
                      className="cineva-input w-full rounded-xl px-3 py-2 text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        placeholder="City"
                        value={theaterCity}
                        onChange={(e) => setTheaterCity(e.target.value)}
                        className="cineva-input rounded-xl px-3 py-2 text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Street Address"
                        value={theaterAddress}
                        onChange={(e) => setTheaterAddress(e.target.value)}
                        className="cineva-input rounded-xl px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                )}
              </>
            )}

            <div className="space-y-1.5">
              <label className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-400">
                Email Address
              </label>
              <input
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="cineva-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-400">
                Password
              </label>
              <input
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="cineva-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-amber-400 py-3 text-sm font-semibold text-black shadow-lg shadow-amber-500/20 hover:bg-amber-300 transition disabled:opacity-50"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === "signin" ? "Sign In" : "Create Account"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
