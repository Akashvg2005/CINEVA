import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  getMovieById,
  getShowById,
  listCinemasMap,
  listScreensMap,
  type BookingDoc,
  type BookingSeatEntry,
  type PaymentDoc,
  type SeatDoc,
} from "@/lib/db";
import { COLLECTIONS, getFirestoreDb } from "@/lib/firebase-admin";
import { holdDocId, type SeatHoldRecord } from "@/lib/seat-holds";
import {
  getStripeClient,
  isRealStripeConfigured,
  isStripeSimulatorEnabled,
} from "@/lib/stripe";
import { checkoutSchema } from "@/lib/validation";

function generateBookingCode() {
  return `CNV-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid checkout input", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { showId, seatIds, holderToken, customerEmail, customerName } =
      parsed.data;
    const uniqueSeatIds = Array.from(new Set(seatIds));
    const session = await auth();
    const nowIso = new Date().toISOString();

    const show = await getShowById(showId);
    if (!show) {
      return NextResponse.json({ error: "Showtime not found" }, { status: 404 });
    }

    const [movie, screensMap, cinemasMap] = await Promise.all([
      getMovieById(show.movieId),
      listScreensMap(),
      listCinemasMap(),
    ]);
    const screen = screensMap.get(show.screenId);
    const cinema = screen ? cinemasMap.get(screen.cinemaId) : undefined;
    if (!movie || !screen || !cinema) {
      return NextResponse.json({ error: "Showtime metadata incomplete" }, { status: 404 });
    }

    const db = getFirestoreDb();
    const bookingId = `bkg_${crypto.randomBytes(8).toString("hex")}`;
    const bookingCode = generateBookingCode();
    const priceTiers = show.priceTiers;

    const booking = await db.runTransaction(async (tx) => {
      const holdRefs = uniqueSeatIds.map((sid) =>
        db.collection(COLLECTIONS.seatHolds).doc(holdDocId(showId, sid))
      );
      const lockRefs = uniqueSeatIds.map((sid) =>
        db
          .collection(COLLECTIONS.confirmedSeatLocks)
          .doc(holdDocId(showId, sid))
      );
      const seatRefs = uniqueSeatIds.map((sid) =>
        db.collection(COLLECTIONS.seats).doc(sid)
      );

      const [holdSnaps, lockSnaps, seatSnaps] = await Promise.all([
        Promise.all(holdRefs.map((r) => tx.get(r))),
        Promise.all(lockRefs.map((r) => tx.get(r))),
        Promise.all(seatRefs.map((r) => tx.get(r))),
      ]);

      if (lockSnaps.some((s) => s.exists)) {
        throw new Error("One or more seats have already been booked.");
      }

      const seatsList: BookingSeatEntry[] = [];
      let totalAmountCents = 0;

      for (let i = 0; i < uniqueSeatIds.length; i++) {
        const holdSnap = holdSnaps[i];
        const seatSnap = seatSnaps[i];
        if (!holdSnap.exists || !seatSnap.exists) {
          throw new Error(
            "Your seat hold expired or does not cover all selected seats. Please re-select seats."
          );
        }
        const hold = holdSnap.data() as SeatHoldRecord;
        if (hold.holderToken !== holderToken || hold.expiresAt <= nowIso) {
          throw new Error(
            "Your seat hold expired or does not cover all selected seats. Please re-select seats."
          );
        }
        const seat = seatSnap.data() as SeatDoc;
        const priceCents = priceTiers[seat.tier] ?? 1500;
        totalAmountCents += priceCents;
        seatsList.push({
          id: `bs_${crypto.randomBytes(6).toString("hex")}`,
          seatId: seat.id,
          seatCode: seat.seatCode,
          tier: seat.tier,
          priceCents,
          status: "PENDING",
        });
      }

      const doc: BookingDoc = {
        id: bookingId,
        bookingCode,
        userId: session?.user?.id ?? null,
        holderToken,
        customerEmail,
        customerName,
        showId,
        status: "PENDING",
        totalAmountCents,
        currency: "usd",
        stripeSessionId: null,
        qrPayload: null,
        seats: seatsList,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      tx.set(db.collection(COLLECTIONS.bookings).doc(bookingId), doc);
      return doc;
    });

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL ||
      new URL(request.url).origin ||
      "http://localhost:3000";

    if (isRealStripeConfigured()) {
      const stripe = getStripeClient();
      const checkoutSession = await stripe.checkout.sessions.create({
        mode: "payment",
        customer_email: customerEmail,
        line_items: booking.seats.map((bs) => ({
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: bs.priceCents,
            product_data: {
              name: `${movie.title} — Seat ${bs.seatCode} (${bs.tier})`,
              description: `${cinema.name} • ${screen.name} • ${show.format} • ${show.language}`,
            },
          },
        })),
        metadata: {
          bookingId: booking.id,
          bookingCode: booking.bookingCode,
          showId: show.id,
          holderToken,
        },
        success_url: `${appUrl}/tickets/${booking.bookingCode}?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${appUrl}/shows/${show.id}?cancelled=1`,
      });

      const paymentDoc: PaymentDoc = {
        id: checkoutSession.id,
        bookingId: booking.id,
        stripeSessionId: checkoutSession.id,
        stripePaymentIntentId: null,
        stripeEventId: null,
        amountCents: booking.totalAmountCents,
        currency: "usd",
        status: "PENDING",
        rawEventType: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      await Promise.all([
        db
          .collection(COLLECTIONS.bookings)
          .doc(booking.id)
          .update({ stripeSessionId: checkoutSession.id, updatedAt: nowIso }),
        db.collection(COLLECTIONS.payments).doc(checkoutSession.id).set(paymentDoc),
      ]);

      return NextResponse.json({
        checkoutUrl: checkoutSession.url,
        bookingId: booking.id,
        bookingCode: booking.bookingCode,
        mode: "stripe",
      });
    }

    if (isStripeSimulatorEnabled()) {
      const simSessionId = `cs_test_sim_${crypto.randomBytes(12).toString("hex")}`;
      const paymentDoc: PaymentDoc = {
        id: simSessionId,
        bookingId: booking.id,
        stripeSessionId: simSessionId,
        stripePaymentIntentId: null,
        stripeEventId: null,
        amountCents: booking.totalAmountCents,
        currency: "usd",
        status: "PENDING",
        rawEventType: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      await Promise.all([
        db
          .collection(COLLECTIONS.bookings)
          .doc(booking.id)
          .update({ stripeSessionId: simSessionId, updatedAt: nowIso }),
        db.collection(COLLECTIONS.payments).doc(simSessionId).set(paymentDoc),
      ]);

      return NextResponse.json({
        checkoutUrl: `${appUrl}/checkout/simulator?bookingCode=${booking.bookingCode}`,
        bookingId: booking.id,
        bookingCode: booking.bookingCode,
        mode: "simulator",
      });
    }

    return NextResponse.json(
      {
        error:
          "Stripe test keys are not configured. Set STRIPE_SECRET_KEY or ENABLE_STRIPE_TEST_SIMULATOR=true.",
      },
      { status: 503 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Checkout failed";
    console.error("POST /api/checkout error:", err);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
