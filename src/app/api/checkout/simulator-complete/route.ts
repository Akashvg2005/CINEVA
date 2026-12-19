import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getBookingByCode } from "@/lib/db";
import {
  getStripeClient,
  getStripeWebhookSecret,
  isRealStripeConfigured,
  isStripeSimulatorEnabled,
} from "@/lib/stripe";
import { processStripeWebhook } from "@/lib/stripe-webhook";

const simCompleteSchema = z.object({
  bookingCode: z.string().min(4),
});

export async function POST(request: Request) {
  if (!isStripeSimulatorEnabled() || isRealStripeConfigured()) {
    return NextResponse.json(
      { error: "Stripe test simulator is disabled." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = simCompleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid bookingCode" }, { status: 400 });
    }

    const booking = await getBookingByCode(parsed.data.bookingCode);

    if (!booking || !booking.stripeSessionId) {
      return NextResponse.json(
        { error: "Pending booking not found" },
        { status: 404 }
      );
    }

    const eventPayload = JSON.stringify({
      id: `evt_sim_${crypto.randomBytes(10).toString("hex")}`,
      object: "event",
      api_version: "2025-02-24.acacia",
      created: Math.floor(Date.now() / 1000),
      type: "checkout.session.completed",
      data: {
        object: {
          id: booking.stripeSessionId,
          object: "checkout.session",
          amount_total: booking.totalAmountCents,
          currency: booking.currency,
          payment_intent: `pi_sim_${crypto.randomBytes(10).toString("hex")}`,
          payment_status: "paid",
          status: "complete",
          metadata: {
            bookingId: booking.id,
            bookingCode: booking.bookingCode,
            showId: booking.showId,
          },
        },
      },
    });

    const stripe = getStripeClient();
    const signature = stripe.webhooks.generateTestHeaderString({
      payload: eventPayload,
      secret: getStripeWebhookSecret(),
    });

    const result = await processStripeWebhook(eventPayload, signature);

    return NextResponse.json({
      ok: true,
      bookingCode: booking.bookingCode,
      webhookResult: result,
    });
  } catch (err) {
    console.error("Simulator webhook error:", err);
    return NextResponse.json(
      { error: "Failed to simulate webhook" },
      { status: 500 }
    );
  }
}
