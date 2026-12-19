import { NextResponse } from "next/server";
import {
  processStripeWebhook,
  WebhookVerificationError,
} from "@/lib/stripe-webhook";

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("stripe-signature");
    const result = await processStripeWebhook(rawBody, signature);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof WebhookVerificationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("Stripe webhook error:", err);
    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 }
    );
  }
}
