import type { Firestore } from "firebase-admin/firestore";
import Redis from "ioredis";
import { COLLECTIONS, getFirestoreDb } from "./firebase-admin";
import type { SeatDoc, ShowDoc } from "./db";

export const MAX_SEATS_PER_HOLD = 8;
export const HOLD_DURATION_MS = 10 * 60 * 1000; // 10 minutes

export interface HoldRequest {
  showId: string;
  seatIds: string[];
  holderToken: string;
  userId?: string | null;
  now?: Date;
}

export interface HoldResult {
  holdIds: string[];
  showId: string;
  seatIds: string[];
  holderToken: string;
  expiresAt: Date;
  backend: "redis+firestore" | "firestore-transaction";
}

export class SeatConflictError extends Error {
  conflictingSeatIds: string[];
  conflictingSeatCodes: string[];

  constructor(message: string, seatIds: string[], seatCodes: string[] = []) {
    super(message);
    this.name = "SeatConflictError";
    this.conflictingSeatIds = seatIds;
    this.conflictingSeatCodes = seatCodes;
  }
}

export class SeatValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SeatValidationError";
  }
}

let cachedRedis: Redis | null = null;
let redisUnavailable = false;

export function getRedisClient(): Redis | null {
  if (redisUnavailable || !process.env.REDIS_URL) return null;
  if (!cachedRedis) {
    cachedRedis = new Redis(process.env.REDIS_URL, {
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      lazyConnect: true,
      connectTimeout: 1500,
    });
    cachedRedis.on("error", () => {
      redisUnavailable = true;
    });
  }
  return cachedRedis;
}

const REDIS_ACQUIRE_LUA = `
local ttl = tonumber(ARGV[1])
local holder = ARGV[2]
for i = 1, #KEYS do
  local current = redis.call("GET", KEYS[i])
  if current and current ~= holder then
    return {0, KEYS[i]}
  end
end
for i = 1, #KEYS do
  redis.call("SET", KEYS[i], holder, "PX", ttl)
end
return {1}
`;

const REDIS_RELEASE_LUA = `
local holder = ARGV[1]
local released = 0
for i = 1, #KEYS do
  local current = redis.call("GET", KEYS[i])
  if current == holder then
    redis.call("DEL", KEYS[i])
    released = released + 1
  end
end
return released
`;

export function seatHoldRedisKey(showId: string, seatId: string) {
  return `cineva:hold:${showId}:${seatId}`;
}

export function holdDocId(showId: string, seatId: string) {
  return `${showId}_${seatId}`;
}

export interface SeatHoldRecord {
  id: string;
  showId: string;
  seatId: string;
  userId: string | null;
  holderToken: string;
  expiresAt: string;
  createdAt: string;
}

export interface SeatHoldStore {
  acquireHolds(req: HoldRequest): Promise<HoldResult>;
  releaseHolds(params: {
    showId: string;
    seatIds?: string[];
    holderToken: string;
  }): Promise<number>;
  getActiveAvailability(
    showId: string,
    now?: Date
  ): Promise<{
    bookedSeatIds: string[];
    heldSeats: Array<{ seatId: string; holderToken: string; expiresAt: Date }>;
  }>;
}

export class FirestoreSeatHoldStore implements SeatHoldStore {
  private dbProvider: () => Firestore;
  private redis: Redis | null;

  constructor(
    dbOrProvider: Firestore | (() => Firestore) = getFirestoreDb,
    redis: Redis | null = getRedisClient()
  ) {
    this.dbProvider =
      typeof dbOrProvider === "function" ? dbOrProvider : () => dbOrProvider;
    this.redis = redis;
  }

  async acquireHolds(req: HoldRequest): Promise<HoldResult> {
    const uniqueSeatIds = Array.from(new Set(req.seatIds));
    if (uniqueSeatIds.length === 0) {
      throw new SeatValidationError("Select at least one seat.");
    }
    if (uniqueSeatIds.length > MAX_SEATS_PER_HOLD) {
      throw new SeatValidationError(
        `You can select up to ${MAX_SEATS_PER_HOLD} seats per booking.`
      );
    }

    const now = req.now ?? new Date();
    const expiresAt = new Date(now.getTime() + HOLD_DURATION_MS);
    const nowIso = now.toISOString();
    const expiresAtIso = expiresAt.toISOString();

    let usedRedis = false;
    const redisKeys = uniqueSeatIds.map((id) => seatHoldRedisKey(req.showId, id));

    if (this.redis) {
      try {
        if (this.redis.status === "wait") {
          await this.redis.connect();
        }
        const res = (await this.redis.eval(
          REDIS_ACQUIRE_LUA,
          redisKeys.length,
          ...redisKeys,
          String(HOLD_DURATION_MS),
          req.holderToken
        )) as [number, string?];

        if (res[0] === 0 && res[1]) {
          const conflictSeatId = res[1].split(":").pop() ?? "";
          throw new SeatConflictError(
            "One or more selected seats are currently held by another guest.",
            [conflictSeatId]
          );
        }
        usedRedis = true;
      } catch (err) {
        if (err instanceof SeatConflictError) throw err;
        usedRedis = false;
      }
    }

    const db = this.dbProvider();

    try {
      const result = await db.runTransaction(async (tx) => {
        const showRef = db.collection(COLLECTIONS.shows).doc(req.showId);
        const showSnap = await tx.get(showRef);
        if (!showSnap.exists) {
          throw new SeatValidationError("Showtime not found.");
        }
        const show = showSnap.data() as ShowDoc;

        const sortedSeatIds = [...uniqueSeatIds].sort();
        const seatRefs = sortedSeatIds.map((id) =>
          db.collection(COLLECTIONS.seats).doc(id)
        );
        const lockRefs = sortedSeatIds.map((id) =>
          db
            .collection(COLLECTIONS.confirmedSeatLocks)
            .doc(holdDocId(req.showId, id))
        );
        const holdRefs = sortedSeatIds.map((id) =>
          db.collection(COLLECTIONS.seatHolds).doc(holdDocId(req.showId, id))
        );

        const [seatSnaps, lockSnaps, holdSnaps] = await Promise.all([
          Promise.all(seatRefs.map((ref) => tx.get(ref))),
          Promise.all(lockRefs.map((ref) => tx.get(ref))),
          Promise.all(holdRefs.map((ref) => tx.get(ref))),
        ]);

        const seatsMap = new Map<string, SeatDoc>();
        for (const snap of seatSnaps) {
          if (!snap.exists) {
            throw new SeatValidationError(
              "One or more seats do not belong to this screen."
            );
          }
          const seat = snap.data() as SeatDoc;
          if (seat.screenId !== show.screenId) {
            throw new SeatValidationError(
              "One or more seats do not belong to this screen."
            );
          }
          seatsMap.set(seat.id, seat);
        }

        // Check confirmed locks (enforces zero double booking)
        const confirmedConflicts: string[] = [];
        const confirmedCodes: string[] = [];
        lockSnaps.forEach((snap, idx) => {
          if (snap.exists) {
            const sid = sortedSeatIds[idx];
            confirmedConflicts.push(sid);
            confirmedCodes.push(seatsMap.get(sid)?.seatCode ?? sid);
          }
        });
        if (confirmedConflicts.length > 0) {
          throw new SeatConflictError(
            "One or more selected seats have already been booked.",
            confirmedConflicts,
            confirmedCodes
          );
        }

        // Check active holds owned by someone else
        const holdConflicts: string[] = [];
        const holdCodes: string[] = [];
        holdSnaps.forEach((snap) => {
          if (!snap.exists) return;
          const hold = snap.data() as SeatHoldRecord;
          if (hold.expiresAt > nowIso && hold.holderToken !== req.holderToken) {
            holdConflicts.push(hold.seatId);
            holdCodes.push(seatsMap.get(hold.seatId)?.seatCode ?? hold.seatId);
          }
        });
        if (holdConflicts.length > 0) {
          throw new SeatConflictError(
            "One or more selected seats are currently held by another guest.",
            holdConflicts,
            holdCodes
          );
        }

        // Write/refresh holds atomically inside Firestore transaction
        const holdIds: string[] = [];
        sortedSeatIds.forEach((seatId, idx) => {
          const id = holdDocId(req.showId, seatId);
          const payload: SeatHoldRecord = {
            id,
            showId: req.showId,
            seatId,
            userId: req.userId ?? null,
            holderToken: req.holderToken,
            expiresAt: expiresAtIso,
            createdAt: nowIso,
          };
          tx.set(holdRefs[idx], payload);
          holdIds.push(id);
        });

        return {
          holdIds,
          showId: req.showId,
          seatIds: sortedSeatIds,
          holderToken: req.holderToken,
          expiresAt,
          backend: usedRedis
            ? ("redis+firestore" as const)
            : ("firestore-transaction" as const),
        };
      });

      return result;
    } catch (err) {
      if (usedRedis && this.redis) {
        await this.redis
          .eval(REDIS_RELEASE_LUA, redisKeys.length, ...redisKeys, req.holderToken)
          .catch(() => {});
      }
      throw err;
    }
  }

  async releaseHolds(params: {
    showId: string;
    seatIds?: string[];
    holderToken: string;
  }): Promise<number> {
    const db = this.dbProvider();
    let releasedCount = 0;
    const targetSeatIds: string[] = [];

    if (params.seatIds && params.seatIds.length > 0) {
      await db.runTransaction(async (tx) => {
        const refs = params.seatIds!.map((seatId) =>
          db
            .collection(COLLECTIONS.seatHolds)
            .doc(holdDocId(params.showId, seatId))
        );
        const snaps = await Promise.all(refs.map((r) => tx.get(r)));
        snaps.forEach((snap, idx) => {
          if (!snap.exists) return;
          const hold = snap.data() as SeatHoldRecord;
          if (hold.holderToken === params.holderToken) {
            tx.delete(refs[idx]);
            releasedCount++;
            targetSeatIds.push(hold.seatId);
          }
        });
      });
    } else {
      const snap = await db
        .collection(COLLECTIONS.seatHolds)
        .where("showId", "==", params.showId)
        .where("holderToken", "==", params.holderToken)
        .get();
      if (!snap.empty) {
        const batch = db.batch();
        for (const doc of snap.docs) {
          const hold = doc.data() as SeatHoldRecord;
          targetSeatIds.push(hold.seatId);
          batch.delete(doc.ref);
          releasedCount++;
        }
        await batch.commit();
      }
    }

    if (this.redis && targetSeatIds.length > 0) {
      try {
        if (this.redis.status === "wait") {
          await this.redis.connect();
        }
        const keys = targetSeatIds.map((id) => seatHoldRedisKey(params.showId, id));
        await this.redis.eval(
          REDIS_RELEASE_LUA,
          keys.length,
          ...keys,
          params.holderToken
        );
      } catch {
        // Ignore Redis release failure; Firestore remains source of truth
      }
    }

    return releasedCount;
  }

  async getActiveAvailability(showId: string, now: Date = new Date()) {
    const db = this.dbProvider();
    const nowIso = now.toISOString();

    const [locksSnap, holdsSnap] = await Promise.all([
      db
        .collection(COLLECTIONS.confirmedSeatLocks)
        .where("showId", "==", showId)
        .get(),
      db
        .collection(COLLECTIONS.seatHolds)
        .where("showId", "==", showId)
        .get(),
    ]);

    const bookedSeatIds = locksSnap.docs.map(
      (d) => (d.data() as { seatId: string }).seatId
    );

    const heldSeats: Array<{
      seatId: string;
      holderToken: string;
      expiresAt: Date;
    }> = [];
    const expiredDocs: FirebaseFirestore.DocumentReference[] = [];

    for (const doc of holdsSnap.docs) {
      const h = doc.data() as SeatHoldRecord;
      if (h.expiresAt <= nowIso) {
        expiredDocs.push(doc.ref);
      } else {
        heldSeats.push({
          seatId: h.seatId,
          holderToken: h.holderToken,
          expiresAt: new Date(h.expiresAt),
        });
      }
    }

    if (expiredDocs.length > 0) {
      const batch = db.batch();
      expiredDocs.forEach((ref) => batch.delete(ref));
      await batch.commit().catch(() => {});
    }

    return { bookedSeatIds, heldSeats };
  }
}

export const seatHoldService = new FirestoreSeatHoldStore();
