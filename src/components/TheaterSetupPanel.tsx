"use client";

import { useState } from "react";
import {
  Building2,
  Loader2,
  MapPin,
  Monitor,
  Plus,
  UserPlus,
  Users,
} from "lucide-react";

interface CinemaItem {
  id: string;
  name: string;
  city: string;
  address: string;
}

interface ScreenItem {
  id: string;
  cinemaId: string;
  name: string;
  format: string;
  seatCount: number;
  cinema: { name: string };
}

interface OwnerOption {
  id: string;
  name: string;
  email: string;
  role: string;
}

export function TheaterSetupPanel({
  role,
  cinemas,
  screens,
  owners = [],
  onUpdated,
}: {
  role: string;
  cinemas: CinemaItem[];
  screens: ScreenItem[];
  owners?: OwnerOption[];
  onUpdated: (message: string, newScreenId?: string) => void;
}) {
  // New Theater State
  const [theaterName, setTheaterName] = useState("");
  const [theaterCity, setTheaterCity] = useState("");
  const [theaterAddress, setTheaterAddress] = useState("");
  const [ownerMode, setOwnerMode] = useState<
    "self" | "new_owner" | "existing_owner"
  >("self");
  const [existingOwnerId, setExistingOwnerId] = useState(owners[0]?.id ?? "");
  const [newOwnerName, setNewOwnerName] = useState("");
  const [newOwnerEmail, setNewOwnerEmail] = useState("");
  const [newOwnerPassword, setNewOwnerPassword] = useState("");
  const [createInitialScreen, setCreateInitialScreen] = useState(true);
  const [initScreenName, setInitScreenName] = useState("Main House Dolby");
  const [initScreenFormat, setInitScreenFormat] = useState("Dolby Atmos");
  const [initScreenRows, setInitScreenRows] = useState(7);
  const [initScreenCols, setInitScreenCols] = useState(10);
  const [creatingTheater, setCreatingTheater] = useState(false);

  // Add Screen State
  const [targetCinemaId, setTargetCinemaId] = useState(cinemas[0]?.id ?? "");
  const [screenName, setScreenName] = useState("");
  const [screenFormat, setScreenFormat] = useState("IMAX");
  const [screenRows, setScreenRows] = useState(7);
  const [screenCols, setScreenCols] = useState(10);
  const [addingScreen, setAddingScreen] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const handleCreateTheater = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreatingTheater(true);
    try {
      const res = await fetch("/api/theater/cinemas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: theaterName.trim(),
          city: theaterCity.trim(),
          address: theaterAddress.trim(),
          ownerMode,
          ...(ownerMode === "existing_owner"
            ? { existingOwnerId: existingOwnerId || owners[0]?.id }
            : {}),
          ...(ownerMode === "new_owner"
            ? {
                newOwner: {
                  name: newOwnerName.trim(),
                  email: newOwnerEmail.trim(),
                  password: newOwnerPassword,
                },
              }
            : {}),
          createInitialScreen,
          initialScreenName: initScreenName.trim() || "Main House 4K",
          initialScreenFormat: initScreenFormat.trim() || "2D",
          initialScreenRows: Number(initScreenRows),
          initialScreenCols: Number(initScreenCols),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Could not create theater.");
        return;
      }

      setTheaterName("");
      setTheaterCity("");
      setTheaterAddress("");
      setNewOwnerName("");
      setNewOwnerEmail("");
      setNewOwnerPassword("");
      if (json.cinema?.id) setTargetCinemaId(json.cinema.id);

      const ownerNote = json.createdOwner
        ? ` and created new owner account ${json.createdOwner.email}`
        : "";
      const screenNote = json.initialScreen
        ? ` with "${json.initialScreen.name}" (${json.initialScreen.seatCount} seats)`
        : "";
      onUpdated(
        `Created theater "${json.cinema?.name}"${screenNote}${ownerNote}.`,
        json.initialScreen?.id
      );
    } catch {
      setError("Network error while creating theater.");
    } finally {
      setCreatingTheater(false);
    }
  };

  const handleAddScreen = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cinemaId = targetCinemaId || cinemas[0]?.id;
    if (!cinemaId) {
      setError("Create or select a theater first.");
      return;
    }
    setAddingScreen(true);
    try {
      const res = await fetch("/api/theater/screens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cinemaId,
          name: screenName.trim(),
          format: screenFormat.trim() || "2D",
          rowsCount: Number(screenRows),
          colsCount: Number(screenCols),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Failed to add screen.");
        return;
      }
      setScreenName("");
      onUpdated(
        `Added screen "${json.screen?.name}" (${json.seatCount} seats ready).`,
        json.screen?.id
      );
    } catch {
      setError("Network error while creating screen.");
    } finally {
      setAddingScreen(false);
    }
  };

  return (
    <div className="space-y-8">
      {error && (
        <div className="rounded-xl border border-[#e07a7a]/40 bg-[#e07a7a]/15 px-4 py-3 text-xs text-[#e07a7a]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_1fr]">
        {/* Create New Theater (with optional New Owner + Initial Screen) */}
        <form
          onSubmit={handleCreateTheater}
          className="cineva-panel rounded-3xl p-6 space-y-5"
        >
          <div>
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-[var(--accent)]">
              <Building2 className="h-3.5 w-3.5" />
              New Venue Provisioning
            </div>
            <h3 className="mt-1 font-serif text-2xl font-semibold text-[var(--text)]">
              Create New Theater
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Launch a new cinema for yourself or onboard a brand-new Theater
              Owner with their first auditorium screen ready to book.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)] sm:col-span-2">
              Theater Name *
              <input
                type="text"
                required
                placeholder="e.g. CINEVA Aurelia Grand"
                value={theaterName}
                onChange={(e) => setTheaterName(e.target.value)}
                className="cineva-input mt-1 w-full rounded-xl px-3.5 py-2.5 text-xs"
              />
            </label>
            <label className="space-y-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
              City *
              <input
                type="text"
                required
                placeholder="Mumbai / New York / London"
                value={theaterCity}
                onChange={(e) => setTheaterCity(e.target.value)}
                className="cineva-input mt-1 w-full rounded-xl px-3.5 py-2.5 text-xs"
              />
            </label>
            <label className="space-y-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
              Address *
              <input
                type="text"
                required
                placeholder="Street, District"
                value={theaterAddress}
                onChange={(e) => setTheaterAddress(e.target.value)}
                className="cineva-input mt-1 w-full rounded-xl px-3.5 py-2.5 text-xs"
              />
            </label>
          </div>

          {/* Owner Assignment */}
          <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface-1)] p-4 space-y-3">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--text-muted)]">
              <UserPlus className="h-3.5 w-3.5 text-[var(--accent)]" />
              Theater Owner Assignment
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 text-xs">
              <button
                type="button"
                onClick={() => setOwnerMode("self")}
                className={`rounded-xl border py-2 px-3 transition ${
                  ownerMode === "self"
                    ? "border-[var(--accent)] bg-[var(--surface-2)] text-[var(--accent)] font-semibold"
                    : "border-[var(--hairline)] bg-[var(--surface-1)] text-[var(--text-muted)] hover:text-[var(--text)]"
                }`}
              >
                My Account
              </button>
              <button
                type="button"
                onClick={() => setOwnerMode("new_owner")}
                className={`rounded-xl border py-2 px-3 transition ${
                  ownerMode === "new_owner"
                    ? "border-amber-400/60 bg-[var(--surface-2)] text-[var(--accent)] font-semibold"
                    : "border-[var(--hairline)] bg-[var(--surface-1)] text-[var(--text-muted)] hover:text-[var(--text)]"
                }`}
              >
                New Owner
              </button>
              {role === "ADMIN" && owners.length > 0 && (
                <button
                  type="button"
                  onClick={() => setOwnerMode("existing_owner")}
                  className={`rounded-xl border py-2 px-3 transition ${
                    ownerMode === "existing_owner"
                      ? "border-emerald-400/60 bg-[#6dbe8a]/15 text-[#6dbe8a] font-semibold"
                      : "border-[var(--hairline)] bg-[var(--surface-1)] text-[var(--text-muted)] hover:text-[var(--text)]"
                  }`}
                >
                  Existing Owner
                </button>
              )}
            </div>

            {ownerMode === "new_owner" && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 pt-1">
                <input
                  type="text"
                  required
                  placeholder="Owner Full Name"
                  value={newOwnerName}
                  onChange={(e) => setNewOwnerName(e.target.value)}
                  className="cineva-input rounded-xl px-3 py-2 text-xs"
                />
                <input
                  type="email"
                  required
                  placeholder="owner@theater.com"
                  value={newOwnerEmail}
                  onChange={(e) => setNewOwnerEmail(e.target.value)}
                  className="cineva-input rounded-xl px-3 py-2 text-xs"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Temp Password (6+)"
                  value={newOwnerPassword}
                  onChange={(e) => setNewOwnerPassword(e.target.value)}
                  className="cineva-input rounded-xl px-3 py-2 text-xs"
                />
              </div>
            )}

            {ownerMode === "existing_owner" && role === "ADMIN" && (
              <select
                value={existingOwnerId}
                onChange={(e) => setExistingOwnerId(e.target.value)}
                className="cineva-input w-full rounded-xl px-3 py-2 text-xs"
              >
                {owners.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} ({o.email}) — {o.role}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Optional Initial Auditorium Screen */}
          <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface-1)] p-4 space-y-3">
            <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-[var(--text)]">
              <span className="inline-flex items-center gap-2 font-medium">
                <Monitor className="h-3.5 w-3.5 text-[var(--accent)]" />
                Create first auditorium screen automatically
              </span>
              <input
                type="checkbox"
                checked={createInitialScreen}
                onChange={(e) => setCreateInitialScreen(e.target.checked)}
                className="accent-[var(--accent)]"
              />
            </label>

            {createInitialScreen && (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 pt-1">
                <input
                  type="text"
                  placeholder="Screen Name"
                  value={initScreenName}
                  onChange={(e) => setInitScreenName(e.target.value)}
                  className="cineva-input col-span-2 rounded-xl px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  placeholder="Format"
                  value={initScreenFormat}
                  onChange={(e) => setInitScreenFormat(e.target.value)}
                  className="cineva-input col-span-2 sm:col-span-2 rounded-xl px-3 py-2 text-xs"
                />
                <label className="font-mono text-[10px] text-[var(--text-muted)]">
                  ROWS (4-10)
                  <input
                    type="number"
                    min={4}
                    max={10}
                    value={initScreenRows}
                    onChange={(e) => setInitScreenRows(Number(e.target.value))}
                    className="cineva-input mt-1 w-full rounded-lg px-2.5 py-1.5 text-xs"
                  />
                </label>
                <label className="font-mono text-[10px] text-[var(--text-muted)]">
                  SEATS/ROW (6-14)
                  <input
                    type="number"
                    min={6}
                    max={14}
                    value={initScreenCols}
                    onChange={(e) => setInitScreenCols(Number(e.target.value))}
                    className="cineva-input mt-1 w-full rounded-lg px-2.5 py-1.5 text-xs"
                  />
                </label>
                <div className="col-span-2 flex items-end pb-1.5 text-xs text-[var(--accent)] font-mono">
                  Capacity preview: {initScreenRows * initScreenCols} seats
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={creatingTheater}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] py-3 text-xs font-semibold text-[var(--accent-ink)] hover:brightness-110 transition disabled:opacity-50"
          >
            {creatingTheater ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Building2 className="h-3.5 w-3.5" />
            )}
            {creatingTheater
              ? "Creating Theater..."
              : ownerMode === "new_owner"
                ? "Create Theater & Owner Account"
                : "Create Theater"}
          </button>
        </form>

        {/* Add New Auditorium Screen */}
        <form
          onSubmit={handleAddScreen}
          className="cineva-panel h-fit rounded-3xl p-6 space-y-4"
        >
          <div>
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-[var(--accent)]">
              <Plus className="h-3.5 w-3.5" />
              Expand Capacity
            </div>
            <h3 className="mt-1 font-serif text-2xl font-semibold text-[var(--text)]">
              Add New Screen
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Add a 3D-ready auditorium hall with tiered STANDARD, PREMIUM &amp;
              VIP seats.
            </p>
          </div>

          <label className="block space-y-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
            Select Theater
            <select
              value={targetCinemaId || cinemas[0]?.id || ""}
              onChange={(e) => setTargetCinemaId(e.target.value)}
              className="cineva-input mt-1 w-full rounded-xl px-3 py-2.5 text-xs"
            >
              {cinemas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.city})
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
            Screen Name *
            <input
              type="text"
              required
              placeholder="e.g. Hall 4 Laser IMAX"
              value={screenName}
              onChange={(e) => setScreenName(e.target.value)}
              className="cineva-input mt-1 w-full rounded-xl px-3.5 py-2.5 text-xs"
            />
          </label>

          <label className="block space-y-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
            Projection Format
            <input
              type="text"
              required
              placeholder="IMAX, Dolby Atmos, 35mm, 2D"
              value={screenFormat}
              onChange={(e) => setScreenFormat(e.target.value)}
              className="cineva-input mt-1 w-full rounded-xl px-3.5 py-2.5 text-xs"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
              Rows (4-10)
              <input
                type="number"
                min={4}
                max={10}
                value={screenRows}
                onChange={(e) => setScreenRows(Number(e.target.value))}
                className="cineva-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
              />
            </label>
            <label className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
              Seats / Row (6-14)
              <input
                type="number"
                min={6}
                max={14}
                value={screenCols}
                onChange={(e) => setScreenCols(Number(e.target.value))}
                className="cineva-input mt-1 w-full rounded-xl px-3 py-2 text-xs"
              />
            </label>
          </div>

          <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-2)] px-3.5 py-2.5 text-xs text-[var(--accent)] font-mono">
            3D Seat Map Preview: {screenRows * screenCols} seats (VIP back rows + couple seating)
          </div>

          <button
            type="submit"
            disabled={addingScreen || cinemas.length === 0}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] py-3 text-xs font-semibold text-[var(--accent-ink)] hover:brightness-110 transition disabled:opacity-50"
          >
            {addingScreen ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            {addingScreen ? "Building Auditorium..." : "Add Auditorium Screen"}
          </button>
        </form>
      </div>

      {/* Directory of Managed Theaters & Screens */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-[var(--accent)]" />
          <h3 className="font-serif text-2xl text-[var(--text)]">
            Your Theaters &amp; Screens ({cinemas.length})
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {cinemas.map((cinema) => {
            const cinemaScreens = screens.filter((s) => s.cinemaId === cinema.id);
            const totalSeats = cinemaScreens.reduce((sum, s) => sum + s.seatCount, 0);
            return (
              <div
                key={cinema.id}
                className="cineva-panel rounded-2xl p-5 space-y-3"
              >
                <div>
                  <h4 className="font-serif text-xl font-semibold text-[var(--text)]">
                    {cinema.name}
                  </h4>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-[var(--text-muted)]">
                    <MapPin className="h-3 w-3 text-[var(--accent)]" />
                    {cinema.city} — {cinema.address}
                  </p>
                </div>

                <div className="flex items-center gap-3 text-[11px] font-mono text-[var(--text-muted)]">
                  <span>{cinemaScreens.length} screens</span>
                  <span className="text-zinc-600">•</span>
                  <span>{totalSeats} total seats</span>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-[var(--hairline)]">
                  {cinemaScreens.length === 0 ? (
                    <p className="text-[11px] text-[var(--text-muted)]">
                      No screens added yet.
                    </p>
                  ) : (
                    cinemaScreens.map((sc) => (
                      <div
                        key={sc.id}
                        className="flex items-center justify-between rounded-xl bg-[var(--surface-1)] px-3 py-2 text-xs"
                      >
                        <span className="truncate text-[var(--text)]">{sc.name}</span>
                        <span className="font-mono text-[10px] text-[var(--text-muted)] shrink-0 ml-2">
                          {sc.format} · {sc.seatCount}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
