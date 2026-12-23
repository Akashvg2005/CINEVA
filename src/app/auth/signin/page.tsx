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
    <div className="min-h-screen px-4 pt-28 pb-20 sm:px-6">
      <div className="cineva-panel mx-auto grid max-w-5xl grid-cols-1 overflow-hidden rounded-3xl lg:grid-cols-[1.05fr_1fr]">
        {/* Editorial left panel */}
        <div className="hidden flex-col justify-between border-r border-[var(--hairline)] bg-gradient-to-br from-[var(--surface-2)] via-[var(--surface-1)] to-[var(--ink)] p-10 lg:flex">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--accent)]">
              <Clapperboard className="h-3.5 w-3.5" />
              CINEVA Access
            </div>
            <h2 className="font-serif text-5xl font-medium leading-[1.03] text-[var(--text)]">
              Private screenings,{" "}
              <span className="italic text-[var(--accent)]">reserved.</span>
            </h2>
            <p className="max-w-sm text-sm leading-relaxed text-[var(--text-muted)]">
              Sign in to access your digital QR passes, or manage movies,
              trailers, IMDb listings, screens, and owners across your cinemas.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-10">
            <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface-1)] p-4">
              <Film className="h-4 w-4 text-[var(--accent)] mb-2" />
              <div className="font-mono text-lg font-medium text-[var(--text)]">4K</div>
              <div className="text-[11px] text-[var(--text-muted)]">Laser &amp; 35mm</div>
            </div>
            <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface-1)] p-4">
              <Building2 className="h-4 w-4 text-[var(--accent)] mb-2" />
              <div className="font-mono text-lg font-medium text-[var(--text)]">Ops</div>
              <div className="text-[11px] text-[var(--text-muted)]">Multi-Theater</div>
            </div>
            <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface-1)] p-4">
              <Sparkles className="h-4 w-4 text-[var(--accent)] mb-2" />
              <div className="font-mono text-lg font-medium text-[var(--text)]">3D</div>
              <div className="text-[11px] text-[var(--text-muted)]">Seat Preview</div>
            </div>
          </div>
        </div>

        {/* Form panel */}
        <div className="p-7 sm:p-10 space-y-6">
          <div className="space-y-1">
            <h1 className="font-serif text-3xl font-medium text-[var(--text)] sm:text-4xl">
              {mode === "signin" ? "Welcome Back" : "Create Account"}
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              {mode === "signin"
                ? "Sign in with a demo account or enter your credentials."
                : "Join as a moviegoer or register your cinema."}
            </p>
          </div>

          <div className="grid grid-cols-2 rounded-xl border border-[var(--hairline)] bg-[var(--surface-2)] p-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
              }}
              className={`rounded-lg py-2 font-medium transition-colors ${
                mode === "signin"
                  ? "bg-[var(--cineva-accent)] text-[var(--accent-ink)] font-semibold"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]"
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
              className={`rounded-lg py-2 font-medium transition-colors ${
                mode === "register"
                  ? "bg-[var(--cineva-accent)] text-[var(--accent-ink)] font-semibold"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              Register
            </button>
          </div>

          {mode === "signin" && (
            <div className="space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                Quick Demo Fill
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo("demo@cineva.film", "cineva123")}
                  className="cineva-btn-glass py-2 text-[11px]"
                >
                  <Sparkles className="h-3 w-3 text-[var(--accent)]" />
                  Member
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo("owner@cineva.film", "owner123")}
                  className="cineva-btn-glass py-2 text-[11px]"
                >
                  <Building2 className="h-3 w-3 text-[var(--accent)]" />
                  Owner
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo("admin@cineva.film", "admin123")}
                  className="cineva-btn-glass py-2 text-[11px]"
                >
                  <ShieldCheck className="h-3 w-3 text-[var(--accent)]" />
                  Admin
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-[#e07a7a]/40 bg-[#e07a7a]/15 px-3.5 py-2.5 text-xs text-[#e07a7a]">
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
                        ? "border-[var(--accent)] bg-[var(--surface-2)] text-[var(--text)] font-medium"
                        : "border-[var(--hairline)] bg-[var(--surface-2)] text-[var(--text-muted)]"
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
                        ? "border-[var(--accent)] bg-[var(--surface-2)] text-[var(--text)] font-medium"
                        : "border-[var(--hairline)] bg-[var(--surface-2)] text-[var(--text-muted)]"
                    }`}
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    Theater Owner
                  </button>
                </div>

                <div className="space-y-1.5">
                  <label className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                    Full Name
                  </label>
                  <div className="cineva-input-wrap">
                    <input
                      type="text"
                      required
                      placeholder="Alex Mercer"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="cineva-input w-full rounded-[14px] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>

                {accountType === "THEATER_OWNER" && (
                  <div className="space-y-2.5 rounded-2xl border border-[var(--hairline)] bg-[var(--surface-2)] p-3.5">
                    <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--accent)]">
                      First Cinema Setup
                    </div>
                    <input
                      type="text"
                      required
                      placeholder="Theater Name"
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
              <label className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                Email Address
              </label>
              <div className="cineva-input-wrap">
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="cineva-input w-full rounded-[14px] px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                Password
              </label>
              <div className="cineva-input-wrap">
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="cineva-input w-full rounded-[14px] px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="cineva-btn-primary w-full py-3 text-sm disabled:opacity-50"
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
