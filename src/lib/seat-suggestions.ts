export type SeatPreference = "center" | "aisle" | "couples" | "quiet";

export interface SuggestableSeat {
  id: string;
  rowLabel: string;
  seatNumber: number;
  seatCode: string;
  tier: "STANDARD" | "PREMIUM" | "VIP";
  posX: number;
  posY: number;
  posZ: number;
  isAisle: boolean;
  isCouple: boolean;
  priceCents: number;
  status: "AVAILABLE" | "BOOKED" | "HELD" | "HELD_BY_YOU";
}

export interface SeatSuggestionGroup {
  seats: SuggestableSeat[];
  score: number;
  totalPriceCents: number;
  reason: string;
}

/**
 * Scores contiguous seat blocks for a given auditorium and preference:
 * - center: horizontal center (posX ~ 0) + optimal 55-70% viewing depth
 * - aisle: seats directly on aisle boundaries
 * - couples: prioritizes isCouple loveseats or 2-seat non-aisle-split pairs
 * - quiet: prefers rear/balcony rows with minimal adjacent occupied seats
 */
export function suggestSeats(params: {
  seats: SuggestableSeat[];
  aisleAfterCols?: number[];
  count: number;
  preference: SeatPreference;
  limit?: number;
}): SeatSuggestionGroup[] {
  const { seats, aisleAfterCols = [], count, preference, limit = 3 } = params;
  if (count < 1 || count > 8 || seats.length === 0) return [];

  // Group seats by row and sort by seatNumber
  const rowsMap = new Map<string, SuggestableSeat[]>();
  for (const s of seats) {
    const arr = rowsMap.get(s.rowLabel) ?? [];
    arr.push(s);
    rowsMap.set(s.rowLabel, arr);
  }

  const orderedRows = Array.from(rowsMap.keys()).sort();
  const totalRows = orderedRows.length || 1;
  const maxAbsX = Math.max(
    1,
    ...seats.map((s) => Math.abs(s.posX))
  );

  // Compute occupancy per row (for quiet-row scoring)
  const rowOccupancy = new Map<string, number>();
  for (const [rowLabel, rowSeats] of rowsMap.entries()) {
    const taken = rowSeats.filter(
      (s) => s.status === "BOOKED" || s.status === "HELD"
    ).length;
    rowOccupancy.set(rowLabel, taken / Math.max(1, rowSeats.length));
  }

  const candidates: SeatSuggestionGroup[] = [];

  for (const rowLabel of orderedRows) {
    const rowSeats = (rowsMap.get(rowLabel) ?? []).sort(
      (a, b) => a.seatNumber - b.seatNumber
    );
    const rowIdx = orderedRows.indexOf(rowLabel);
    const depthRatio = totalRows > 1 ? rowIdx / (totalRows - 1) : 0.5;

    for (let i = 0; i <= rowSeats.length - count; i++) {
      const window = rowSeats.slice(i, i + count);

      // Every seat must be available (or already held by the requesting user)
      const allAvailable = window.every(
        (s) => s.status === "AVAILABLE" || s.status === "HELD_BY_YOU"
      );
      if (!allAvailable) continue;

      // Verify seats are physically contiguous & do not cross an aisle gap
      let crossesAisle = false;
      for (let j = 0; j < window.length - 1; j++) {
        if (window[j + 1].seatNumber !== window[j].seatNumber + 1) {
          crossesAisle = true;
          break;
        }
        if (aisleAfterCols.includes(window[j].seatNumber)) {
          crossesAisle = true;
          break;
        }
      }
      if (crossesAisle) continue;

      const avgX =
        window.reduce((sum, s) => sum + Math.abs(s.posX), 0) / window.length;
      const centerScore = Math.max(0, 1 - avgX / maxAbsX);
      // Sweet spot depth ~ 0.6 (rows 55-75% back from screen)
      const depthSweetSpot = Math.max(0, 1 - Math.abs(depthRatio - 0.62) * 1.6);

      const hasAisle = window.some((s) => s.isAisle);
      const coupleCount = window.filter((s) => s.isCouple).length;
      const occ = rowOccupancy.get(rowLabel) ?? 0;

      // Check immediate neighbors on left & right of the window
      const leftNeighbor = rowSeats[i - 1];
      const rightNeighbor = rowSeats[i + count];
      const neighborTaken =
        (leftNeighbor &&
        (leftNeighbor.status === "BOOKED" || leftNeighbor.status === "HELD")
          ? 1
          : 0) +
        (rightNeighbor &&
        (rightNeighbor.status === "BOOKED" || rightNeighbor.status === "HELD")
          ? 1
          : 0);

      let score = 0;
      let reason = "";

      switch (preference) {
        case "center": {
          score = centerScore * 65 + depthSweetSpot * 30 - neighborTaken * 4;
          reason = `Centered sightline in Row ${rowLabel} (${Math.round(
            centerScore * 100
          )}% axis alignment)`;
          break;
        }
        case "aisle": {
          score =
            (hasAisle ? 62 : 10) +
            depthSweetSpot * 22 +
            centerScore * 10 -
            neighborTaken * 3;
          reason = hasAisle
            ? `Direct aisle access in Row ${rowLabel}`
            : `Near-aisle seating in Row ${rowLabel}`;
          break;
        }
        case "couples": {
          const isPair = count === 2;
          score =
            (coupleCount === count ? 58 : coupleCount > 0 ? 32 : 12) +
            (isPair ? 15 : 0) +
            centerScore * 18 +
            depthRatio * 10 -
            neighborTaken * 5;
          reason =
            coupleCount > 0
              ? `Plush couple-row seats in Row ${rowLabel}`
              : `Contiguous side-by-side pair in Row ${rowLabel}`;
          break;
        }
        case "quiet": {
          const emptyRowBonus = (1 - occ) * 45;
          const backRowBonus = depthRatio * 35;
          const isolationBonus = (2 - neighborTaken) * 12;
          score = emptyRowBonus + backRowBonus + isolationBonus;
          reason = `Low-density Row ${rowLabel} (${Math.round(
            (1 - occ) * 100
          )}% open row, minimal neighbors)`;
          break;
        }
      }

      candidates.push({
        seats: window,
        score: Number(score.toFixed(2)),
        totalPriceCents: window.reduce((sum, s) => sum + s.priceCents, 0),
        reason,
      });
    }
  }

  return candidates.sort((a, b) => b.score - a.score).slice(0, limit);
}
