import type { Firestore } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";
import {
  HOLD_DURATION_MS,
  holdDocId,
  FirestoreSeatHoldStore,
  SeatConflictError,
  SeatValidationError,
} from "@/lib/seat-holds";

/**
 * In-memory transactional Firestore mock that serializes runTransaction calls
 * and simulates document get/set/delete/where queries.
 */
function createMockFirestore(options?: {
  confirmedSeatIds?: string[];
  initialHolds?: Array<{
    showId: string;
    seatId: string;
    holderToken: string;
    expiresAt: string;
  }>;
}) {
  const store = new Map<string, Map<string, Record<string, unknown>>>([
    ["shows", new Map([["show-1", { id: "show-1", screenId: "screen-1" }]])],
    [
      "seats",
      new Map(
        Array.from({ length: 10 }, (_, i) => [
          `seat-${i + 1}`,
          { id: `seat-${i + 1}`, screenId: "screen-1", seatCode: `A${i + 1}` },
        ])
      ),
    ],
    ["seatHolds", new Map()],
    ["confirmedSeatLocks", new Map()],
  ]);

  for (const h of options?.initialHolds ?? []) {
    const id = holdDocId(h.showId, h.seatId);
    store.get("seatHolds")!.set(id, { id, userId: null, createdAt: h.expiresAt, ...h });
  }

  for (const seatId of options?.confirmedSeatIds ?? []) {
    const id = holdDocId("show-1", seatId);
    store.get("confirmedSeatLocks")!.set(id, {
      showId: "show-1",
      seatId,
      bookingId: "booking-1",
    });
  }

  let txLock = Promise.resolve();

  const makeDocRef = (col: string, id: string) => ({
    col,
    id,
    get: async () => {
      const data = store.get(col)?.get(id);
      return { exists: Boolean(data), data: () => data };
    },
  });

  const dbMock = {
    collection: (col: string) => ({
      doc: (id: string) => makeDocRef(col, id),
      where: (field: string, _op: string, val: unknown) => {
        const filters = [{ field, val }];
        const queryObj = {
          where: (f2: string, _op2: string, v2: unknown) => {
            filters.push({ field: f2, val: v2 });
            return queryObj;
          },
          get: async () => {
            const entries = Array.from((store.get(col) ?? new Map()).entries())
              .filter(([, d]) => filters.every((f) => d[f.field] === f.val))
              .map(([id, d]) => ({
                id,
                ref: makeDocRef(col, id),
                data: () => d,
              }));
            return { empty: entries.length === 0, docs: entries };
          },
        };
        return queryObj;
      },
    }),
    batch: () => {
      const ops: Array<() => void> = [];
      return {
        delete: (ref: { col: string; id: string }) => {
          ops.push(() => store.get(ref.col)?.delete(ref.id));
        },
        commit: async () => {
          ops.forEach((op) => op());
        },
      };
    },
    runTransaction: async <T>(
      fn: (tx: {
        get: (ref: { col: string; id: string }) => Promise<{
          exists: boolean;
          data: () => Record<string, unknown> | undefined;
        }>;
        set: (ref: { col: string; id: string }, data: Record<string, unknown>) => void;
        delete: (ref: { col: string; id: string }) => void;
      }) => Promise<T>
    ): Promise<T> => {
      const prev = txLock;
      let release!: () => void;
      txLock = new Promise<void>((r) => {
        release = r;
      });
      await prev;
      try {
        const pendingWrites: Array<() => void> = [];
        const tx = {
          get: async (ref: { col: string; id: string }) => {
            const data = store.get(ref.col)?.get(ref.id);
            return { exists: Boolean(data), data: () => data };
          },
          set: (ref: { col: string; id: string }, data: Record<string, unknown>) => {
            pendingWrites.push(() => {
              if (!store.has(ref.col)) store.set(ref.col, new Map());
              store.get(ref.col)!.set(ref.id, data);
            });
          },
          delete: (ref: { col: string; id: string }) => {
            pendingWrites.push(() => store.get(ref.col)?.delete(ref.id));
          },
        };
        const result = await fn(tx);
        pendingWrites.forEach((w) => w());
        return result;
      } finally {
        release();
      }
    },
  };

  return { db: dbMock as unknown as Firestore, store };
}

describe("FirestoreSeatHoldStore (ACID transaction fallback & concurrency)", () => {
  it("acquires a 10-minute hold for up to 8 seats", async () => {
    const { db } = createMockFirestore();
    const store = new FirestoreSeatHoldStore(db, null);
    const now = new Date("2026-12-17T12:00:00.000Z");

    const result = await store.acquireHolds({
      showId: "show-1",
      seatIds: ["seat-1", "seat-2"],
      holderToken: "user-token-a",
      now,
    });

    expect(result.backend).toBe("firestore-transaction");
    expect(result.seatIds).toEqual(["seat-1", "seat-2"]);
    expect(result.expiresAt.getTime()).toBe(now.getTime() + HOLD_DURATION_MS);
  });

  it("rejects selecting more than 8 seats", async () => {
    const { db } = createMockFirestore();
    const store = new FirestoreSeatHoldStore(db, null);

    await expect(
      store.acquireHolds({
        showId: "show-1",
        seatIds: Array.from({ length: 9 }, (_, i) => `seat-${i + 1}`),
        holderToken: "user-token-a",
      })
    ).rejects.toBeInstanceOf(SeatValidationError);
  });

  it("prevents two concurrent users from holding the same seat", async () => {
    const { db } = createMockFirestore();
    const store = new FirestoreSeatHoldStore(db, null);
    const now = new Date("2026-12-17T12:00:00.000Z");

    const [first, second] = await Promise.allSettled([
      store.acquireHolds({
        showId: "show-1",
        seatIds: ["seat-4", "seat-5"],
        holderToken: "user-token-a",
        now,
      }),
      store.acquireHolds({
        showId: "show-1",
        seatIds: ["seat-5", "seat-6"],
        holderToken: "user-token-b",
        now,
      }),
    ]);

    const fulfilled = [first, second].filter((r) => r.status === "fulfilled");
    const rejected = [first, second].filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(
      SeatConflictError
    );
  });

  it("allows another user to hold a seat once the previous hold expires", async () => {
    const expiredIso = "2026-12-17T11:45:00.000Z";
    const { db } = createMockFirestore({
      initialHolds: [
        {
          showId: "show-1",
          seatId: "seat-3",
          holderToken: "user-token-a",
          expiresAt: expiredIso,
        },
      ],
    });

    const store = new FirestoreSeatHoldStore(db, null);
    const now = new Date("2026-12-17T12:00:00.000Z");

    const res = await store.acquireHolds({
      showId: "show-1",
      seatIds: ["seat-3"],
      holderToken: "user-token-b",
      now,
    });

    expect(res.holderToken).toBe("user-token-b");
    expect(res.seatIds).toEqual(["seat-3"]);
  });

  it("blocks holding seats that are already confirmed as booked", async () => {
    const { db } = createMockFirestore({
      confirmedSeatIds: ["seat-7"],
    });
    const store = new FirestoreSeatHoldStore(db, null);

    await expect(
      store.acquireHolds({
        showId: "show-1",
        seatIds: ["seat-7"],
        holderToken: "user-token-a",
      })
    ).rejects.toBeInstanceOf(SeatConflictError);
  });

  it("releases holds only for the matching holderToken", async () => {
    const futureIso = "2026-12-17T12:10:00.000Z";
    const { db, store: memStore } = createMockFirestore({
      initialHolds: [
        {
          showId: "show-1",
          seatId: "seat-1",
          holderToken: "user-token-a",
          expiresAt: futureIso,
        },
      ],
    });
    const store = new FirestoreSeatHoldStore(db, null);

    const wrongRelease = await store.releaseHolds({
      showId: "show-1",
      seatIds: ["seat-1"],
      holderToken: "user-token-b",
    });
    expect(wrongRelease).toBe(0);
    expect(memStore.get("seatHolds")!.size).toBe(1);

    const rightRelease = await store.releaseHolds({
      showId: "show-1",
      seatIds: ["seat-1"],
      holderToken: "user-token-a",
    });
    expect(rightRelease).toBe(1);
    expect(memStore.get("seatHolds")!.size).toBe(0);
  });
});
