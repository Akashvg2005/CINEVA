"use client";

import { useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Building2, Film, Loader2, Sparkles, User } from "lucide-react";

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
            ? "Auth server configuration error. Check Firebase credentials and AUTH_SECRET."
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

  const fillDemoUser = () => {
    setMode("signin");
    setEmail("demo@cineva.film");
    setPassword("cineva123");
  };

  const fillOwnerUser = () => {
    setMode("signin");
    setEmail("owner@cineva.film");
    setPassword("owner123");
  };

  const fillAdminUser = () => {
    setMode("signin");
    setEmail("admin@cineva.film");
    setPassword("admin123");
  };

  return (
    <div className="mx-auto max-w-md px-4 pt-28 pb-20">
      <div className="rounded-3xl border border-white/15 bg-white/[0.03] p-8 backdrop-blur-xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-400/40 bg-amber-400/10">
            <Film className="h-5 w-5 text-amber-300" />
          </div>
          <div>
            <h1 className="font-serif text-3xl font-semibold text-white">
              {mode === "signin" ? "Welcome Back" : "Join CINEVA"}
            </h1>
            <p className="text-xs text-zinc-400">
              {mode === "signin"
                ? "Sign in as a guest, theater partner, or admin"
                : "Create a moviegoer or theater partner account"}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <button
            type="button"
            onClick={fillDemoUser}
            className="flex items-center justify-center gap-1 rounded-xl border border-amber-400/30 bg-amber-400/10 px-2.5 py-2 text-[11px] font-medium text-amber-200 hover:bg-amber-400/20 transition"
          >
            <Sparkles className="h-3 w-3" />
            Member
          </button>
          <button
            type="button"
            onClick={fillOwnerUser}
            className="flex items-center justify-center gap-1 rounded-xl border border-sky-400/30 bg-sky-400/10 px-2.5 py-2 text-[11px] font-medium text-sky-200 hover:bg-sky-400/20 transition"
          >
            <Building2 className="h-3 w-3" />
            Theatre
          </button>
          <button
            type="button"
            onClick={fillAdminUser}
            className="flex items-center justify-center gap-1 rounded-xl border border-white/20 bg-white/5 px-2.5 py-2 text-[11px] font-medium text-zinc-200 hover:bg-white/10 transition"
          >
            Admin
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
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
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs transition ${
                    accountType === "USER"
                      ? "border-amber-400 bg-amber-400/15 text-amber-200 font-semibold"
                      : "border-white/15 bg-black/40 text-zinc-400"
                  }`}
                >
                  <User className="h-3.5 w-3.5" />
                  Movie Fan
                </button>
                <button
                  type="button"
                  onClick={() => setAccountType("THEATER_OWNER")}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs transition ${
                    accountType === "THEATER_OWNER"
                      ? "border-sky-400 bg-sky-400/15 text-sky-200 font-semibold"
                      : "border-white/15 bg-black/40 text-zinc-400"
                  }`}
                >
                  <Building2 className="h-3.5 w-3.5" />
                  Theater Owner
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-mono uppercase tracking-wider text-zinc-400">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-white/40 focus:outline-none"
                />
              </div>

              {accountType === "THEATER_OWNER" && (
                <div className="space-y-3 rounded-2xl border border-sky-400/25 bg-sky-400/5 p-3.5">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-sky-300">
                    Your Cinema Details
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="Theater Name (e.g. Grand Metro Cinema)"
                    value={theaterName}
                    onChange={(e) => setTheaterName(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      placeholder="City"
                      value={theaterCity}
                      onChange={(e) => setTheaterCity(e.target.value)}
                      className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="text"
                      placeholder="Street Address"
                      value={theaterAddress}
                      onChange={(e) => setTheaterAddress(e.target.value)}
                      className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>
              )}
            </>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-mono uppercase tracking-wider text-zinc-400">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-white/40 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-mono uppercase tracking-wider text-zinc-400">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-white/40 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-white py-3 text-sm font-semibold text-black hover:bg-zinc-200 transition disabled:opacity-50"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === "signin" ? "Sign In" : "Create Account"}
          </button>
        </form>

        <div className="text-center text-xs text-zinc-400">
          {mode === "signin" ? (
            <>
              New to CINEVA?{" "}
              <button
                type="button"
                onClick={() => setMode("register")}
                className="text-amber-300 hover:underline"
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => setMode("signin")}
                className="text-amber-300 hover:underline"
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
