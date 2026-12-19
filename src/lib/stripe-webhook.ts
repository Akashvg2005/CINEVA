import type { Firestore } from "firebase-admin/firestore";
import type Stripe from "stripe";
import { COLLECTIONS, getFirestoreDb } from "./firebase-admin";
import type { BookingDoc, PaymentDoc } from "./db";
import { holdDocId } from "./seat-holds";
import { getStripeClient, getStripeWebhookSecret } from "./stripe";

export class WebhookVerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WebhookVerificationError";
  }
}

export interface WebhookProcessResult {
  received: true;
  eventId: string;
  eventType: string;
  outcome: "processed" | "duplicate" | "ignored";
  bookingId?: string;
}

export interface WebhookDeps {
  db?: Firestore;
  constructEvent?: (rawBody: string, signature: string, secret: string) => Stripe.Event;
  webhookSecret?: string;
}

function defaultConstructEvent(
  rawBody: string,
  signature: string,
  secret: string
): Stripe.Event {
  const stripe = getStripeClient();
  return stripe.webhooks.constructEvent(rawBody, signature, secret);
}

export async function processStripeWebhook(
  rawBody: string,
  signature: string | null,
  deps: WebhookDeps = {}
): Promise<WebhookProcessResult> {
  if (!signature) {
    throw new WebhookVerificationError("Missing stripe-signature header.");
  }

  const secret = deps.webhookSecret ?? getStripeWebhookSecret();
  const construct = deps.constructEvent ?? defaultConstructEvent;

  let event: Stripe.Event;
  try {
    event = construct(rawBody, signature, secret);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Invalid webhook signature.";
    throw new WebhookVerificationError(message);
  }

  const db = deps.db ?? getFirestoreDb();

  // Resolve booking outside transaction first if needed by stripeSessionId
  let resolvedBookingId: string | undefined;
  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.expired"
  ) {
    const session = event.data.object as Stripe.Checkout.Session;
    resolvedBookingId = session.metadata?.bookingId;
    if (!resolvedBookingId) {
      const bySession = await db
        .collection(COLLECTIONS.bookings)
        .where("stripeSessionId", "==", session.id)
        .limit(1)
        .get();
      if (!bySession.empty) {
        resolvedBookingId = bySession.docs[0].id;
      }
    }
  }

  return db.runTransaction(async (tx) => {
    const eventRef = db.collection(COLLECTIONS.webhookEvents).doc(event.id);
    const eventSnap = await tx.get(eventRef);
    if (eventSnap.exists) {
      return {
        received: true,
        eventId: event.id,
        eventType: event.type,
        outcome: "duplicate",
      };
    }

    const nowIso = new Date().toISOString();

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      if (!resolvedBookingId) {
        tx.set(eventRef, {
          eventId: event.id,
          type: event.type,
          processedAt: nowIso,
        });
        return {
          received: true,
          eventId: event.id,
          eventType: event.type,
          outcome: "ignored",
        };
      }

      const bookingRef = db
        .collection(COLLECTIONS.bookings)
        .doc(resolvedBookingId);
      const bookingSnap = await tx.get(bookingRef);
      if (!bookingSnap.exists) {
        tx.set(eventRef, {
          eventId: event.id,
          type: event.type,
          processedAt: nowIso,
        });
        return {
          received: true,
          eventId: event.id,
          eventType: event.type,
          outcome: "ignored",
        };
      }

      const booking = bookingSnap.data() as BookingDoc;
      if (booking.status === "CONFIRMED") {
        tx.set(eventRef, {
          eventId: event.id,
          type: event.type,
          processedAt: nowIso,
        });
        return {
          received: true,
          eventId: event.id,
          eventType: event.type,
          outcome: "duplicate",
          bookingId: booking.id,
        };
      }

      // Check confirmedSeatLocks atomically to enforce unique (showId, seatId)
      const lockRefs = booking.seats.map((s) =>
        db
          .collection(COLLECTIONS.confirmedSeatLocks)
          .doc(holdDocId(booking.showId, s.seatId))
      );
      const lockSnaps = await Promise.all(lockRefs.map((r) => tx.get(r)));
      for (const lockSnap of lockSnaps) {
        if (lockSnap.exists) {
          const existingLock = lockSnap.data() as { bookingId: string };
          if (existingLock.bookingId !== booking.id) {
            throw new Error(
              "Seat conflict: one or more seats were already confirmed by another booking."
            );
          }
        }
      }

      const paymentRef = db.collection(COLLECTIONS.payments).doc(session.id);
      const paymentSnap = await tx.get(paymentRef);
      const existingPayment = paymentSnap.exists
        ? (paymentSnap.data() as PaymentDoc)
        : null;

      // Record webhook event idempotently
      tx.set(eventRef, {
        eventId: event.id,
        type: event.type,
        processedAt: nowIso,
      });

      const seatCodes = booking.seats.map((s) => s.seatCode);
      const qrPayload = JSON.stringify({
        v: 1,
        bookingId: booking.id,
        bookingCode: booking.bookingCode,
        showId: booking.showId,
        seats: seatCodes,
        confirmedAt: nowIso,
      });

      const confirmedSeats = booking.seats.map((s) => ({
        ...s,
        status: "CONFIRMED" as const,
      }));

      tx.update(bookingRef, {
        status: "CONFIRMED",
        stripeSessionId: session.id,
        qrPayload,
        seats: confirmedSeats,
        updatedAt: nowIso,
      });

      // Create permanent confirmedSeatLocks & remove temporary holds
      booking.seats.forEach((s, idx) => {
        tx.set(lockRefs[idx], {
          showId: booking.showId,
          seatId: s.seatId,
          bookingId: booking.id,
          confirmedAt: nowIso,
        });
        const holdRef = db
          .collection(COLLECTIONS.seatHolds)
          .doc(holdDocId(booking.showId, s.seatId));
        tx.delete(holdRef);
      });

      const paymentIntentId =
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id ?? null;

      const paymentDoc: PaymentDoc = {
        id: session.id,
        bookingId: booking.id,
        stripeSessionId: session.id,
        stripePaymentIntentId: paymentIntentId,
        stripeEventId: event.id,
        amountCents: session.amount_total ?? booking.totalAmountCents,
        currency: session.currency ?? booking.currency,
        status: "SUCCEEDED",
        rawEventType: event.type,
        createdAt: existingPayment?.createdAt ?? nowIso,
        updatedAt: nowIso,
      };
      tx.set(paymentRef, paymentDoc);

      return {
        received: true,
        eventId: event.id,
        eventType: event.type,
        outcome: "processed",
        bookingId: booking.id,
      };
    }

    if (event.type === "checkout.session.expired") {
      const session = event.data.object as Stripe.Checkout.Session;
      tx.set(eventRef, {
        eventId: event.id,
        type: event.type,
        processedAt: nowIso,
      });

      if (!resolvedBookingId) {
        return {
          received: true,
          eventId: event.id,
          eventType: event.type,
          outcome: "ignored",
        };
      }

      const bookingRef = db
        .collection(COLLECTIONS.bookings)
        .doc(resolvedBookingId);
      const bookingSnap = await tx.get(bookingRef);
      if (bookingSnap.exists) {
        const booking = bookingSnap.data() as BookingDoc;
        if (booking.status === "PENDING") {
          tx.update(bookingRef, {
            status: "EXPIRED",
            seats: booking.seats.map((s) => ({
              ...s,
              status: "CANCELLED" as const,
            })),
            updatedAt: nowIso,
          });
          const paymentRef = db
            .collection(COLLECTIONS.payments)
            .doc(session.id);
          tx.set(
            paymentRef,
            {
              status: "FAILED",
              stripeEventId: event.id,
              rawEventType: event.type,
              updatedAt: nowIso,
            },
            { merge: true }
          );
          for (const s of booking.seats) {
            tx.delete(
              db
                .collection(COLLECTIONS.seatHolds)
                .doc(holdDocId(booking.showId, s.seatId))
            );
          }
        }
        return {
          received: true,
          eventId: event.id,
          eventType: event.type,
          outcome: "processed",
          bookingId: booking.id,
        };
      }

      return {
        received: true,
        eventId: event.id,
        eventType: event.type,
        outcome: "ignored",
      };
    }

    tx.set(eventRef, {
      eventId: event.id,
      type: event.type,
      processedAt: nowIso,
    });
    return {
      received: true,
      eventId: event.id,
      eventType: event.type,
      outcome: "ignored",
    };
  });
}
