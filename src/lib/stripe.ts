import Stripe from "stripe";

let stripeClient: Stripe | null = null;

export function isRealStripeConfigured(): boolean {
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  return (
    (key.startsWith("sk_test_") || key.startsWith("sk_live_")) &&
    key !== "sk_test_..." &&
    key.length > 20
  );
}

export function isStripeSimulatorEnabled(): boolean {
  return process.env.ENABLE_STRIPE_TEST_SIMULATOR === "true";
}

export function getStripeWebhookSecret(): string {
  return process.env.STRIPE_WEBHOOK_SECRET || "whsec_cineva_local_test_secret";
}

export function getStripeClient(): Stripe {
  if (!stripeClient) {
    const key = isRealStripeConfigured()
      ? (process.env.STRIPE_SECRET_KEY as string)
      : "sk_test_cineva_local_placeholder_key";
    stripeClient = new Stripe(key);
  }
  return stripeClient;
}
