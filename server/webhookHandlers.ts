import { getStripeSync } from "./stripeClient";
import * as storage from "./airtable-storage";

export async function processStripeWebhook(rawBody: Buffer, signature: string): Promise<void> {
  if (!Buffer.isBuffer(rawBody)) {
    throw new Error("Webhook payload must be a Buffer. Ensure rawBody is passed correctly.");
  }

  const stripeSync = await getStripeSync();

  // Verifies signature and syncs event to PostgreSQL stripe schema
  await stripeSync.processWebhook(rawBody, signature);

  // After verified signature, parse event for order creation logic
  const event = JSON.parse(rawBody.toString());

  if (event.type === "checkout.session.completed") {
    await handleCheckoutComplete(event.data.object);
  }
}

async function handleCheckoutComplete(session: any): Promise<void> {
  const paymentIntentId = session.payment_intent as string;
  const sessionId = session.id as string;

  if (!paymentIntentId) {
    console.log("No payment intent on session — skipping order creation");
    return;
  }

  // Idempotency: check if order already created for this payment
  const existing = await storage.findOrderByPaymentIntentId(paymentIntentId);
  if (existing) {
    console.log(`Order already exists for payment intent ${paymentIntentId}`);
    return;
  }

  const meta = session.metadata || {};
  let items: any[] = [];
  try {
    items = JSON.parse(meta.items || "[]");
  } catch {
    console.error("Failed to parse items from metadata");
    return;
  }

  await storage.createOrder({
    customer: {
      firstName: meta.customer_first_name || meta.customer_name || "Guest",
      lastName: meta.customer_last_name || "",
      mobileRaw: meta.customer_phone || "",
      email: meta.customer_email || undefined,
    },
    orderForDate: meta.order_for_date,
    orderType: meta.order_type as "Delivery" | "Pickup",
    deliveryPostcode: meta.delivery_postcode || undefined,
    deliveryAddress: meta.delivery_address || undefined,
    deliverySuburb: meta.delivery_suburb || undefined,
    deliveryFee: parseFloat(meta.delivery_fee || "0"),
    spiceLevel: meta.spice_level || undefined,
    notes: meta.notes || undefined,
    items,
    stripePaymentIntentId: paymentIntentId,
    stripeCheckoutSessionId: sessionId,
  });

  console.log(`Order created from Stripe session ${sessionId}`);
}
