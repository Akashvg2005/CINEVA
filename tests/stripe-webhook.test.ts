import type { Firestore } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";
import Stripe from "stripe";
import {
  processStripeWebhook,
  WebhookVerificationError,
} from "@/lib/stripe-webhook";
import { holdDocId } from "@/lib/seat-holds";

const TEST_SECRET = "whsec_test_secret_cineva_123";
const stripe = new Stripe("sk_test_mock_key");

function createWebhookMockFirestore() {
  const store = new Map<string, Map<string, Record<string, unknown>>>([
    ["webhookEvents", new Map()],
    [
      "bookings",
      new Map([
        [
          "booking-101",
          {
            id: "booking-101",
            bookingCode: "CNV-101ABC",
            showId: "show-1",
            holderToken: "holder-xyz",
            status: "PENDING",
            totalAmountCents: 4800,
            currency: "usd",
            stripeSessionId: "cs_test_101",
            qrPayload: null,
            seats: [
              {
                id: "bs-1",
                seatId: "seat-1",
                seatCode: "E5",
                tier: "PREMIUM",
                priceCents: 2400,
                status: "PENDING",
              },
              {
                id: "bs-2",
                seatId: "seat-2",
                seatCode: "E6",
                tier: "PREMIUM",
                priceCents: 2400,
                status: "PENDING",
              },
            ],
          },
        ],
      ]),
    ],
    [
      "seatHolds",
      new Map([
        [holdDocId("show-1", "seat-1"), { id: holdDocId("show-1", "seat-1"), showId: "show-1", seatId: "seat-1", holderToken: "holder-xyz" }],
        [holdDocId("show-1", "seat-2"), { id: holdDocId("show-1", "seat-2"), showId: "show-1", seatId: "seat-2", holderToken: "holder-xyz" }],
      ]),
    ],
    ["confirmedSeatLocks", new Map()],
    ["payments", new Map()],
  ]);

  const makeDocRef = (col: string, id: string) => ({ col, id });

  const dbMock = {
    collection: (col: string) => ({
      doc: (id: string) => makeDocRef(col, id),
      where: (field: string, _op: string, val: unknown) => ({
        limit: () => ({
          get: async () => {
            const entries = Array.from((store.get(col) ?? new Map()).entries())
              .filter(([, d]) => d[field] === val)
              .map(([id, d]) => ({ id, data: () => d }));
            return { empty: entries.length === 0, docs: entries };
          },
        }),
      }),
    }),
    runTransaction: async <T>(
      fn: (tx: {
        get: (ref: { col: string; id: string }) => Promise<{
          exists: boolean;
          data: () => Record<string, unknown> | undefined;
        }>;
        set: (
          ref: { col: string; id: string },
          data: Record<string, unknown>,
          opts?: { merge?: boolean }
        ) => void;
        update: (ref: { col: string; id: string }, data: Record<string, unknown>) => void;
        delete: (ref: { col: string; id: string }) => void;
      }) => Promise<T>
    ): Promise<T> => {
      const ops: Array<() => void> = [];
      const tx = {
        get: async (ref: { col: string; id: string }) => {
          const data = store.get(ref.col)?.get(ref.id);
          return { exists: Boolean(data), data: () => data };
        },
        set: (
          ref: { col: string; id: string },
          data: Record<string, unknown>,
          opts?: { merge?: boolean }
        ) => {
          ops.push(() => {
            if (!store.has(ref.col)) store.set(ref.col, new Map());
            const colMap = store.get(ref.col)!;
            if (opts?.merge && colMap.has(ref.id)) {
              colMap.set(ref.id, { ...colMap.get(ref.id)!, ...data });
            } else {
              colMap.set(ref.id, data);
            }
          });
        },
        update: (ref: { col: string; id: string }, data: Record<string, unknown>) => {
          ops.push(() => {
            const cur = store.get(ref.col)?.get(ref.id);
            if (cur) store.get(ref.col)!.set(ref.id, { ...cur, ...data });
          });
        },
        delete: (ref: { col: string; id: string }) => {
          ops.push(() => store.get(ref.col)?.delete(ref.id));
        },
      };
      const res = await fn(tx);
      ops.forEach((op) => op());
      return res;
    },
  };

  return { db: dbMock as unknown as Firestore, store };
}

describe("Stripe Webhook Handler (Firestore)", () => {
  it("rejects requests with missing or invalid stripe signatures", async () => {
    const { db } = createWebhookMockFirestore();

    await expect(
      processStripeWebhook("{}", null, { db, webhookSecret: TEST_SECRET })
    ).rejects.toBeInstanceOf(WebhookVerificationError);

    await expect(
      processStripeWebhook("{}", "t=123,v1=invalid_sig", {
        db,
        webhookSecret: TEST_SECRET,
        constructEvent: (raw, sig, secret) =>
          stripe.webhooks.constructEvent(raw, sig, secret),
      })
    ).rejects.toBeInstanceOf(WebhookVerificationError);
  });

  it("confirms booking, creates confirmedSeatLocks, records payment, and clears holds", async () => {
    const { db, store } = createWebhookMockFirestore();

    const payload = JSON.stringify({
      id: "evt_test_001",
      object: "event",
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_test_101",
          object: "checkout.session",
          amount_total: 4800,
          currency: "usd",
          payment_intent: "pi_test_101",
          metadata: { bookingId: "booking-101" },
        },
      },
    });

    const sig = stripe.webhooks.generateTestHeaderString({
      payload,
      secret: TEST_SECRET,
    });

    const result = await processStripeWebhook(payload, sig, {
      db,
      webhookSecret: TEST_SECRET,
      constructEvent: (raw, s, secret) =>
        stripe.webhooks.constructEvent(raw, s, secret),
    });

    expect(result.outcome).toBe("processed");
    const booking = store.get("bookings")!.get("booking-101")!;
    expect(booking.status).toBe("CONFIRMED");
    expect(String(booking.qrPayload)).toContain("CNV-101ABC");
    expect(store.get("confirmedSeatLocks")!.size).toBe(2);
    expect(store.get("seatHolds")!.size).toBe(0);
    expect(store.get("payments")!.size).toBe(1);
    expect(store.get("payments")!.get("cs_test_101")!.status).toBe("SUCCEEDED");
  });

  it("is idempotent when the same webhook event is delivered multiple times", async () => {
    const { db, store } = createWebhookMockFirestore();

    const payload = JSON.stringify({
      id: "evt_test_duplicate",
      object: "event",
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_test_101",
          object: "checkout.session",
          amount_total: 4800,
          currency: "usd",
          payment_intent: "pi_test_101",
          metadata: { bookingId: "booking-101" },
        },
      },
    });

    const sig = stripe.webhooks.generateTestHeaderString({
      payload,
      secret: TEST_SECRET,
    });

    const deps = {
      db,
      webhookSecret: TEST_SECRET,
      constructEvent: (raw: string, s: string, secret: string) =>
        stripe.webhooks.constructEvent(raw, s, secret),
    };

    const first = await processStripeWebhook(payload, sig, deps);
    const second = await processStripeWebhook(payload, sig, deps);

    expect(first.outcome).toBe("processed");
    expect(second.outcome).toBe("duplicate");
    expect(store.get("payments")!.size).toBe(1);
  });

  it("marks booking expired and releases holds on checkout.session.expired", async () => {
    const { db, store } = createWebhookMockFirestore();

    const payload = JSON.stringify({
      id: "evt_test_expired",
      object: "event",
      type: "checkout.session.expired",
      data: {
        object: {
          id: "cs_test_101",
          object: "checkout.session",
          metadata: { bookingId: "booking-101" },
        },
      },
    });

    const sig = stripe.webhooks.generateTestHeaderString({
      payload,
      secret: TEST_SECRET,
    });

    const res = await processStripeWebhook(payload, sig, {
      db,
      webhookSecret: TEST_SECRET,
      constructEvent: (raw, s, secret) =>
        stripe.webhooks.constructEvent(raw, s, secret),
    });

    expect(res.outcome).toBe("processed");
    const booking = store.get("bookings")!.get("booking-101")!;
    expect(booking.status).toBe("EXPIRED");
    expect(store.get("seatHolds")!.size).toBe(0);
  });
});
