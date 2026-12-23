"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useSession } from "next-auth/react";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Clock,
  CreditCard,
  Eye,
  Grid,
  Loader2,
  Maximize2,
  ShieldCheck,
  Sparkles,
  Wand2,
} from "lucide-react";
import { formatCents, formatShowDate, formatShowTime } from "@/lib/format";
import type { SeatPreference } from "@/lib/seat-suggestions";
import { useMotionPreference } from "./MotionPreferenceProvider";
import type { CameraPreset, SeatDTO } from "./Auditorium3D";

const Auditorium3D = dynamic(
  () => import("./Auditorium3D").then((mod) => mod.Auditorium3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[480px] sm:h-[580px] w-full items-center justify-center rounded-2xl border border-white/10 bg-[#050508]">
        <div className="flex items-center gap-3 text-sm text-zinc-400">
          <Loader2 className="h-5 w-5 animate-spin text-amber-400" />
          <span>Rendering 3D auditorium...</span>
        </div>
      </div>
    ),
  }
);

interface ShowMeta {
  id: string;
  startTime: string;
  format: string;
  language: string;
  movie: {
    slug: string;
    title: string;
    posterUrl: string;
    accentColor: string;
    secondaryColor: string;
    durationMinutes: number;
    rating: string;
  };
  cinema: {
    name: string;
    city: string;
    address: string;
  };
  screen: {
    id: string;
    name: string;
    format: string;
    seatLayout: {
      rows: string[];
      columns: number;
      screenWidth: number;
    };
  };
}

interface SeatSuggestionDTO {
  seats: SeatDTO[];
  score: number;
  totalPriceCents: number;
  reason: string;
}

function getOrCreateHolderToken(): string {
  if (typeof window === "undefined") return "";
  let token = window.sessionStorage.getItem("cineva_holder_token");
  if (!token) {
    token = `cnv_${crypto.randomUUID().replace(/-/g, "")}`;
    window.sessionStorage.setItem("cineva_holder_token", token);
  }
  return token;
}

export function SeatMapClient({
  initialShow,
  initialSeats,
}: {
  initialShow: ShowMeta;
  initialSeats: SeatDTO[];
}) {
  const { data: session } = useSession();
  const { reducedMotion } = useMotionPreference();

  const [holderToken, setHolderToken] = useState<string>("");
  const [seats, setSeats] = useState<SeatDTO[]>(initialSeats);
  const [myHoldExpiresAt, setMyHoldExpiresAt] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [preset, setPreset] = useState<CameraPreset>("wide");
  const [povSeat, setPovSeat] = useState<SeatDTO | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const auditoriumContainerRef = useRef<HTMLDivElement>(null);
  const savedScrollYRef = useRef<number>(0);
  const [viewMode, setViewMode] = useState<"3d" | "2d">("3d");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState<string>("");
  const [isMutatingHold, setIsMutatingHold] = useState(false);

  // Smart Seat Suggestion Engine state
  const [partySize, setPartySize] = useState<number>(2);
  const [preference, setPreference] = useState<SeatPreference>("center");
  const [suggestions, setSuggestions] = useState<SeatSuggestionDTO[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  // Keyboard navigation roving focus state
  const [focusedCoord, setFocusedCoord] = useState<{ r: number; c: number }>({
    r: 0,
    c: 0,
  });
  const gridButtonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const [nameInput, setNameInput] = useState<string | null>(null);
  const [emailInput, setEmailInput] = useState<string | null>(null);
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  const customerName = nameInput ?? session?.user?.name ?? "";
  const customerEmail = emailInput ?? session?.user?.email ?? "";

  useEffect(() => {
    const id = setTimeout(() => {
      setHolderToken(getOrCreateHolderToken());
    }, 0);
    return () => clearTimeout(id);
  }, []);

  // Sync fullscreen state with native browser Fullscreen API (handles browser Esc cleanly)
  useEffect(() => {
    const getFsElement = () =>
      document.fullscreenElement ??
      (document as Document & { webkitFullscreenElement?: Element | null })
        .webkitFullscreenElement ??
      null;

    const handleFsChange = () => {
      const activeEl = getFsElement();
      if (!activeEl) {
        setIsFullscreen(false);
        setPovSeat(null);
        // Restore exact scroll offset after native browser fullscreen collapses
        window.setTimeout(() => {
          window.scrollTo({ top: savedScrollYRef.current, behavior: "instant" as ScrollBehavior });
          window.dispatchEvent(new Event("resize"));
        }, 50);
      } else if (activeEl === auditoriumContainerRef.current) {
        setIsFullscreen(true);
      }
      requestAnimationFrame(() => {
        window.dispatchEvent(new Event("resize"));
      });
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isFullscreen) {
        e.preventDefault();
        const activeEl = getFsElement();
        if (activeEl) {
          const exit =
            document.exitFullscreen?.bind(document) ??
            (
              document as Document & {
                webkitExitFullscreen?: () => Promise<void>;
              }
            ).webkitExitFullscreen?.bind(document);
          if (exit) {
            Promise.resolve(exit()).catch(() => {});
          }
        }
        setIsFullscreen(false);
      }
    };

    document.addEventListener("fullscreenchange", handleFsChange);
    document.addEventListener("webkitfullscreenchange", handleFsChange);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("fullscreenchange", handleFsChange);
      document.removeEventListener("webkitfullscreenchange", handleFsChange);
      window.removeEventListener("keydown", handleKey);
    };
  }, [isFullscreen]);

  // Lock page scroll and hide floating navbar/concierge while 3D seat map is fullscreen
  useEffect(() => {
    if (isFullscreen) {
      document.documentElement.dataset.seatFullscreen = "true";
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      const t1 = window.setTimeout(() => window.dispatchEvent(new Event("resize")), 60);
      const t2 = window.setTimeout(() => window.dispatchEvent(new Event("resize")), 260);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
        delete document.documentElement.dataset.seatFullscreen;
        document.body.style.overflow = prevOverflow;
      };
    }
    delete document.documentElement.dataset.seatFullscreen;
    const t = window.setTimeout(() => window.dispatchEvent(new Event("resize")), 60);
    return () => window.clearTimeout(t);
  }, [isFullscreen]);

  const enterFullscreen = useCallback(() => {
    savedScrollYRef.current = window.scrollY;
    setViewMode("3d");
    setIsFullscreen(true);
    // Call native Fullscreen API directly inside user click gesture (required by Safari/Chrome)
    const el = auditoriumContainerRef.current as
      | (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> })
      | null;
    const activeEl =
      document.fullscreenElement ??
      (document as Document & { webkitFullscreenElement?: Element | null })
        .webkitFullscreenElement ??
      null;
    if (el && activeEl !== el) {
      const req = el.requestFullscreen ?? el.webkitRequestFullscreen;
      if (req) {
        Promise.resolve(req.call(el)).catch(() => {
          // Graceful fixed-viewport fullscreen fallback remains active
        });
      }
    }
  }, []);

  const exitFullscreen = useCallback(() => {
    setIsFullscreen(false);
    setPovSeat(null);
    const activeEl =
      document.fullscreenElement ??
      (document as Document & { webkitFullscreenElement?: Element | null })
        .webkitFullscreenElement ??
      null;
    if (activeEl) {
      const exit =
        document.exitFullscreen?.bind(document) ??
        (
          document as Document & {
            webkitExitFullscreen?: () => Promise<void>;
          }
        ).webkitExitFullscreen?.bind(document);
      if (exit) {
        Promise.resolve(exit()).catch(() => {});
      }
    }
    window.setTimeout(() => {
      window.scrollTo({ top: savedScrollYRef.current, behavior: "instant" as ScrollBehavior });
      window.dispatchEvent(new Event("resize"));
    }, 60);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) {
      exitFullscreen();
    } else {
      enterFullscreen();
    }
  }, [isFullscreen, enterFullscreen, exitFullscreen]);

  const refreshSeats = useCallback(async () => {
    if (!holderToken) return;
    try {
      const res = await fetch(
        `/api/shows/${initialShow.id}/seats?holderToken=${encodeURIComponent(holderToken)}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = await res.json();
      setSeats(data.seats);
      setMyHoldExpiresAt(data.myHoldExpiresAt);
    } catch {
      // Ignore transient poll errors
    }
  }, [initialShow.id, holderToken]);

  useEffect(() => {
    if (!holderToken) return;
    const init = setTimeout(() => {
      void refreshSeats();
    }, 0);
    const interval = setInterval(refreshSeats, 4000);
    return () => {
      clearTimeout(init);
      clearInterval(interval);
    };
  }, [holderToken, refreshSeats]);

  useEffect(() => {
    if (!myHoldExpiresAt) return;
    const timer = setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      if (new Date(myHoldExpiresAt).getTime() <= now) {
        void refreshSeats();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [myHoldExpiresAt, refreshSeats]);

  const secondsLeft = myHoldExpiresAt
    ? Math.max(
        0,
        Math.floor((new Date(myHoldExpiresAt).getTime() - nowMs) / 1000)
      )
    : 0;

  const selectedSeats = useMemo(
    () => seats.filter((s) => s.status === "HELD_BY_YOU"),
    [seats]
  );

  const totalCents = useMemo(
    () => selectedSeats.reduce((sum, s) => sum + s.priceCents, 0),
    [selectedSeats]
  );

  const handleToggleSeat = async (seat: SeatDTO) => {
    if (!holderToken || isMutatingHold) return;
    setErrorMsg(null);

    const isSelected = seat.status === "HELD_BY_YOU";
    if (!isSelected && selectedSeats.length >= 8) {
      const msg = "You can select up to 8 seats per booking.";
      setErrorMsg(msg);
      setAnnouncement(msg);
      return;
    }

    setIsMutatingHold(true);
    try {
      if (isSelected) {
        const res = await fetch("/api/holds", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            showId: initialShow.id,
            seatIds: [seat.id],
            holderToken,
          }),
        });
        if (!res.ok) {
          const d = await res.json().catch(() => ({}));
          setErrorMsg(d.error || "Could not release seat.");
        } else {
          if (povSeat?.id === seat.id) {
            setPovSeat(null);
          }
          setAnnouncement(`Released seat ${seat.seatCode}.`);
        }
      } else {
        const nextIds = [...selectedSeats.map((s) => s.id), seat.id];
        const res = await fetch("/api/holds", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            showId: initialShow.id,
            seatIds: nextIds,
            holderToken,
          }),
        });
        const d = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg = d.error || "Seat is no longer available.";
          setErrorMsg(msg);
          setAnnouncement(msg);
        } else {
          if (d.hold?.expiresAt) {
            setMyHoldExpiresAt(d.hold.expiresAt);
          }
          // Smoothly transition camera into eye-level screen view from this seat
          setPovSeat(seat);
          setAnnouncement(
            `Held seat ${seat.seatCode}, ${seat.tier} tier, for 10 minutes. Showing screen view from this seat.`
          );
        }
      }
      await refreshSeats();
    } finally {
      setIsMutatingHold(false);
    }
  };

  const handleFindBestSeats = async () => {
    setLoadingSuggestions(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/shows/${initialShow.id}/suggest-seats`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            count: partySize,
            preference,
            holderToken,
          }),
        }
      );
      const data = await res.json();
      if (res.ok) {
        setSuggestions(data.suggestions ?? []);
        if ((data.suggestions ?? []).length === 0) {
          setErrorMsg(
            `No contiguous block of ${partySize} available seats found.`
          );
        }
      }
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const handleApplySuggestion = async (group: SeatSuggestionDTO) => {
    if (!holderToken || isMutatingHold) return;
    setIsMutatingHold(true);
    setErrorMsg(null);
    try {
      if (selectedSeats.length > 0) {
        await fetch("/api/holds", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            showId: initialShow.id,
            holderToken,
          }),
        });
      }
      const res = await fetch("/api/holds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          showId: initialShow.id,
          seatIds: group.seats.map((s) => s.id),
          holderToken,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "Could not hold suggested seats.");
      } else {
        if (data.hold?.expiresAt) setMyHoldExpiresAt(data.hold.expiresAt);
        if (group.seats[0]) setPovSeat(group.seats[0]);
        setAnnouncement(
          `Held suggested seats ${group.seats.map((s) => s.seatCode).join(", ")}.`
        );
      }
      await refreshSeats();
    } finally {
      setIsMutatingHold(false);
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedSeats.length === 0 || !holderToken) return;
    setErrorMsg(null);
    setIsCheckingOut(true);

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          showId: initialShow.id,
          seatIds: selectedSeats.map((s) => s.id),
          holderToken,
          customerName,
          customerEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to initiate checkout.");
        await refreshSeats();
        return;
      }
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
      }
    } catch {
      setErrorMsg("Network error while creating checkout session.");
    } finally {
      setIsCheckingOut(false);
    }
  };

  const rowsGrouped = useMemo(() => {
    const map = new Map<string, SeatDTO[]>();
    for (const seat of seats) {
      const list = map.get(seat.rowLabel) ?? [];
      list.push(seat);
      map.set(seat.rowLabel, list);
    }
    return Array.from(map.entries());
  }, [seats]);

  const moveGridFocus = (nextR: number, nextC: number) => {
    const clampedR = Math.max(0, Math.min(rowsGrouped.length - 1, nextR));
    const rowLen = rowsGrouped[clampedR]?.[1]?.length ?? 1;
    const clampedC = Math.max(0, Math.min(rowLen - 1, nextC));
    setFocusedCoord({ r: clampedR, c: clampedC });
    const btn = gridButtonRefs.current.get(`${clampedR}:${clampedC}`);
    btn?.focus();
  };

  const handleSeatKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    r: number,
    c: number,
    seat: SeatDTO
  ) => {
    switch (e.key) {
      case "ArrowRight":
        e.preventDefault();
        moveGridFocus(r, c + 1);
        break;
      case "ArrowLeft":
        e.preventDefault();
        moveGridFocus(r, c - 1);
        break;
      case "ArrowDown":
        e.preventDefault();
        moveGridFocus(r + 1, c);
        break;
      case "ArrowUp":
        e.preventDefault();
        moveGridFocus(r - 1, c);
        break;
      case "Home":
        e.preventDefault();
        moveGridFocus(r, 0);
        break;
      case "End":
        e.preventDefault();
        moveGridFocus(r, (rowsGrouped[r]?.[1]?.length ?? 1) - 1);
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        if (seat.status === "AVAILABLE" || seat.status === "HELD_BY_YOU") {
          void handleToggleSeat(seat);
        }
        break;
    }
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");
  const accent = initialShow.movie.accentColor;

  return (
    <div className="mx-auto max-w-7xl px-4 pt-24 pb-20 sm:px-6">
      {/* Screen reader live region */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {/* Top Breadcrumb & Show Summary */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <Link
            href={`/movies/${initialShow.movie.slug}`}
            className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to {initialShow.movie.title}
          </Link>
          <h1 className="font-serif text-3xl font-semibold text-white sm:text-4xl">
            {initialShow.movie.title}
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400">
            {initialShow.cinema.name} • {initialShow.screen.name} •{" "}
            <span className="text-zinc-200 font-medium">
              {formatShowDate(initialShow.startTime)} at{" "}
              {formatShowTime(initialShow.startTime)}
            </span>{" "}
            • {initialShow.format} ({initialShow.language})
          </p>
        </div>

        {selectedSeats.length > 0 && myHoldExpiresAt && (
          <div
            className="flex items-center gap-3 rounded-2xl border px-4 py-2.5 backdrop-blur-md"
            style={{
              borderColor: `${accent}66`,
              backgroundColor: `${accent}18`,
            }}
          >
            <Clock className="h-4 w-4" style={{ color: accent }} />
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-300">
                Seats Held For
              </div>
              <div className="font-mono text-lg font-bold text-white">
                {mins}:{secs}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Smart Seat Suggestion Engine Bar */}
      <div className="mb-5 rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-mono uppercase tracking-wider text-amber-300">
              <Wand2 className="h-3.5 w-3.5" />
              Smart Seat Finder
            </span>
            <label className="flex items-center gap-1.5 text-zinc-300 ml-2">
              <span>Seats:</span>
              <select
                aria-label="Party size"
                value={partySize}
                onChange={(e) => setPartySize(Number(e.target.value))}
                className="rounded-lg border border-white/15 bg-black/70 px-2 py-1 text-white"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-wrap gap-1.5 ml-1" role="group" aria-label="Seating preference">
              {(
                [
                  ["center", "Center"],
                  ["aisle", "Aisle"],
                  ["couples", "Couples"],
                  ["quiet", "Quiet Rows"],
                ] as const
              ).map(([prefKey, prefLabel]) => (
                <button
                  key={prefKey}
                  type="button"
                  aria-pressed={preference === prefKey}
                  onClick={() => setPreference(prefKey)}
                  className={`rounded-full px-3 py-1 text-xs transition ${
                    preference === prefKey
                      ? "bg-amber-400 text-black font-semibold"
                      : "border border-white/15 bg-black/40 text-zinc-300 hover:border-white/30"
                  }`}
                >
                  {prefLabel}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleFindBestSeats}
            disabled={loadingSuggestions}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-black hover:bg-zinc-200 transition disabled:opacity-50"
          >
            {loadingSuggestions ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            Suggest Seats
          </button>
        </div>

        {suggestions.length > 0 && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 pt-1">
            {suggestions.map((sg, i) => (
              <button
                key={i}
                type="button"
                onClick={() => handleApplySuggestion(sg)}
                className="flex flex-col justify-between rounded-xl border border-white/15 bg-black/50 p-3 text-left hover:border-amber-400/60 transition"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-white">
                    {sg.seats.map((s) => s.seatCode).join(", ")}
                  </span>
                  <span className="font-mono text-xs text-amber-300">
                    {formatCents(sg.totalPriceCents)}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-zinc-400">{sg.reason}</p>
                <span className="mt-1.5 text-[10px] font-mono uppercase tracking-wider text-emerald-300">
                  Click to Hold These Seats
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-5 flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_360px]">
        {/* Left: 3D Auditorium + Camera Presets + Accessible Keyboard Grid */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex items-center gap-1.5 text-xs font-mono text-zinc-400 mr-1">
                <Camera className="h-3.5 w-3.5" /> Angle:
              </span>
              {(
                [
                  ["wide", "Auditorium"],
                  ["sweetspot", "Sweet Spot"],
                  ["overhead", "Overhead"],
                  ["vip", "VIP Balcony"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setViewMode("3d");
                    setPovSeat(null);
                    setPreset(key);
                  }}
                  className={`rounded-full px-3 py-1 text-xs transition ${
                    viewMode === "3d" && !povSeat && preset === key
                      ? "bg-white text-black font-semibold"
                      : "border border-white/15 bg-white/5 text-zinc-300 hover:bg-white/10"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={enterFullscreen}
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/15 px-3.5 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-400/25 transition"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                Fullscreen 3D
              </button>

              <button
                type="button"
                onClick={() => setViewMode((m) => (m === "3d" ? "2d" : "3d"))}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs text-zinc-200 hover:bg-white/10 transition"
              >
                <Grid className="h-3.5 w-3.5" />
                {viewMode === "3d" ? "Keyboard / 2D Grid" : "3D Auditorium"}
              </button>
            </div>
          </div>

          {viewMode === "3d" ? (
            <Auditorium3D
              seats={seats}
              screenWidth={initialShow.screen.seatLayout.screenWidth ?? 16}
              movieTitle={initialShow.movie.title}
              accentColor={accent}
              secondaryColor={initialShow.movie.secondaryColor}
              preset={preset}
              povSeat={povSeat}
              reducedMotion={reducedMotion}
              isFullscreen={isFullscreen}
              containerRefExternal={auditoriumContainerRef}
              onToggleFullscreen={toggleFullscreen}
              onExitPov={() => setPovSeat(null)}
              onToggleSeat={handleToggleSeat}
              fullscreenHud={
                <div className="pointer-events-auto absolute inset-x-4 bottom-4 z-20 mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-black/85 px-4 py-3 backdrop-blur-xl">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ["wide", "Auditorium"],
                        ["sweetspot", "Sweet Spot"],
                        ["overhead", "Overhead"],
                        ["vip", "VIP Balcony"],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setPovSeat(null);
                          setPreset(key);
                        }}
                        className={`rounded-full px-3 py-1 text-[11px] transition ${
                          !povSeat && preset === key
                            ? "bg-white text-black font-semibold"
                            : "border border-white/15 bg-white/5 text-zinc-300 hover:bg-white/15"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                    {selectedSeats.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setPovSeat(s)}
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[11px] font-semibold text-black"
                        style={{ backgroundColor: accent }}
                        title={`View screen from ${s.seatCode}`}
                      >
                        <Eye className="h-3 w-3" />
                        {s.seatCode}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-3">
                    {selectedSeats.length > 0 && myHoldExpiresAt && (
                      <span className="font-mono text-xs text-amber-300">
                        Hold {mins}:{secs}
                      </span>
                    )}
                    <span className="font-mono text-sm font-bold text-white">
                      {formatCents(totalCents)}
                    </span>
                    <button
                      type="button"
                      onClick={exitFullscreen}
                      className="rounded-full px-4 py-1.5 text-xs font-semibold text-black transition hover:brightness-110"
                      style={{ backgroundColor: accent }}
                    >
                      {selectedSeats.length > 0
                        ? "Done & Checkout"
                        : "Close Fullscreen"}
                    </button>
                  </div>
                </div>
              }
            />
          ) : null}

          {/* Accessible Keyboard-Navigable Seat Grid (always available for keyboard/SR users, prominently displayed in 2D mode) */}
          <div
            className={
              viewMode === "2d"
                ? "rounded-2xl border border-white/10 bg-[#08080D] p-6 overflow-x-auto"
                : "rounded-2xl border border-white/10 bg-[#08080D]/80 p-4 overflow-x-auto"
            }
          >
            <div className="mb-3 flex items-center justify-between text-[11px] font-mono text-zinc-400">
              <span>
                Classic Seat Grid
              </span>
              <span>Screen Front ↑</span>
            </div>
            {viewMode === "2d" && (
              <div
                className="mx-auto mb-8 h-2 w-3/4 rounded-full"
                style={{
                  backgroundColor: accent,
                  boxShadow: `0 0 24px ${accent}`,
                }}
              />
            )}
            <div
              role="grid"
              aria-label={`Seat map for ${initialShow.movie.title}`}
              className="space-y-2 min-w-[520px]"
            >
              {rowsGrouped.map(([rowLabel, rowSeats], rIdx) => (
                <div
                  key={rowLabel}
                  role="row"
                  aria-label={`Row ${rowLabel}`}
                  className="flex items-center justify-center gap-2"
                >
                  <span
                    aria-hidden="true"
                    className="w-6 font-mono text-xs text-zinc-500"
                  >
                    {rowLabel}
                  </span>
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {rowSeats.map((seat, cIdx) => {
                      const disabled =
                        seat.status === "BOOKED" || seat.status === "HELD";
                      const selected = seat.status === "HELD_BY_YOU";
                      const isFocusedCell =
                        focusedCoord.r === rIdx && focusedCoord.c === cIdx;
                      const statusLabel =
                        seat.status === "HELD_BY_YOU"
                          ? "Selected by you"
                          : seat.status === "HELD"
                            ? "Held by another guest"
                            : seat.status === "BOOKED"
                              ? "Occupied"
                              : "Available";

                      return (
                        <button
                          key={seat.id}
                          ref={(el) => {
                            if (el) {
                              gridButtonRefs.current.set(`${rIdx}:${cIdx}`, el);
                            } else {
                              gridButtonRefs.current.delete(`${rIdx}:${cIdx}`);
                            }
                          }}
                          type="button"
                          role="gridcell"
                          tabIndex={isFocusedCell ? 0 : -1}
                          aria-disabled={disabled}
                          aria-selected={selected}
                          aria-label={`Row ${seat.rowLabel} Seat ${seat.seatNumber}, ${seat.tier} tier, ${formatCents(
                            seat.priceCents
                          )}, ${statusLabel}`}
                          onFocus={() => setFocusedCoord({ r: rIdx, c: cIdx })}
                          onKeyDown={(e) => handleSeatKeyDown(e, rIdx, cIdx, seat)}
                          onClick={() => {
                            if (!disabled && !isMutatingHold) {
                              void handleToggleSeat(seat);
                            }
                          }}
                          className={`h-8 w-8 rounded-md text-[10px] font-mono font-semibold transition focus:outline-none focus:ring-2 focus:ring-amber-300 ${
                            selected
                              ? "text-black scale-105 shadow-md"
                              : seat.status === "HELD"
                                ? "bg-amber-500/80 text-black cursor-not-allowed"
                                : seat.status === "BOOKED"
                                  ? "bg-zinc-800 text-zinc-600 cursor-not-allowed"
                                  : seat.tier === "VIP"
                                    ? "border border-amber-400/50 bg-purple-900/50 text-zinc-100 hover:bg-purple-700/60"
                                    : seat.tier === "PREMIUM"
                                      ? "bg-blue-900/50 text-zinc-100 hover:bg-blue-700/60"
                                      : "bg-slate-800 text-zinc-200 hover:bg-slate-700"
                          }`}
                          style={selected ? { backgroundColor: accent } : undefined}
                        >
                          {seat.seatNumber}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-xs text-zinc-300">
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-sm bg-slate-600" /> Standard
            </span>
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-sm bg-blue-600" /> Premium
            </span>
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-sm bg-purple-600 ring-1 ring-amber-400" />{" "}
              VIP Recliner
            </span>
            <span className="flex items-center gap-2">
              <span
                className="h-3 w-3 rounded-sm"
                style={{ backgroundColor: accent }}
              />{" "}
              Your Selection
            </span>
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-sm bg-amber-500" /> Held by Guest
            </span>
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-sm bg-zinc-800" /> Occupied
            </span>
          </div>
        </div>

        {/* Right: Booking Summary & Stripe Test Checkout */}
        <aside className="h-fit rounded-2xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-md space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl font-semibold text-white">
              Your Tickets
            </h2>
            <span className="font-mono text-xs text-zinc-400">
              {selectedSeats.length} / 8 seats
            </span>
          </div>

          {selectedSeats.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 p-6 text-center text-sm text-zinc-400 space-y-2">
              <Sparkles className="mx-auto h-5 w-5 text-zinc-500" />
              <p>
                Click up to 8 available seats in the 3D auditorium or keyboard grid
                to lock a 10-minute hold.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1">
              {selectedSeats.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm"
                >
                  <div>
                    <span className="font-mono font-semibold text-white">
                      Seat {s.seatCode}
                    </span>
                    <span className="ml-2 text-xs text-zinc-400">{s.tier}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-zinc-200">
                      {formatCents(s.priceCents)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setViewMode("3d");
                        setPovSeat(s);
                      }}
                      title={`Preview screen view from ${s.seatCode}`}
                      className="inline-flex items-center gap-1 text-xs text-amber-300 hover:text-amber-200 transition"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleSeat(s)}
                      className="text-xs text-zinc-500 hover:text-rose-400 transition"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-white/10 pt-4 flex items-center justify-between">
            <span className="text-sm text-zinc-400">Total</span>
            <span className="font-mono text-2xl font-bold text-white">
              {formatCents(totalCents)}
            </span>
          </div>

          <form onSubmit={handleCheckout} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="checkout-name"
                className="block text-xs font-mono uppercase tracking-wider text-zinc-400"
              >
                Full Name
              </label>
              <input
                id="checkout-name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Alex Rivera"
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-white/40 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="checkout-email"
                className="block text-xs font-mono uppercase tracking-wider text-zinc-400"
              >
                Ticket Email
              </label>
              <input
                id="checkout-email"
                type="email"
                required
                value={customerEmail}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="alex@example.com"
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-white/40 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={selectedSeats.length === 0 || isCheckingOut || isMutatingHold}
              className="flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-semibold text-black transition disabled:opacity-40 disabled:cursor-not-allowed hover:brightness-110"
              style={{ backgroundColor: accent }}
            >
              {isCheckingOut ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Preparing Checkout...
                </>
              ) : (
                <>
                  <CreditCard className="h-4 w-4" />
                  Continue to Checkout
                </>
              )}
            </button>

            <p className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-500">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Encrypted checkout • Instant digital QR pass
            </p>
          </form>
        </aside>
      </div>
    </div>
  );
}
