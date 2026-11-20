import { stripe } from "@/lib/stripe";
import type Stripe from "stripe";
import { sql } from "@/lib/db";
import {
  handleCheckoutCompleted,
  handleSubscriptionChange,
} from "@/lib/subscriptions";

export async function POST(req: Request) {
  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return new Response("missing signature", { status: 400 });
  }

  const rawBody = await req.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      rawBody,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!,
    );
  } catch (err) {
    console.error("signature verification failed:", (err as Error).message);
    return new Response("bad signature", { status: 400 });
  }

  try {
    // Stripe redelivers events (retries after a timeout, occasional duplicates).
    // Skip any we've already handled. Failed attempts are never recorded below,
    // so their retries still run.
    const seen = await sql`
      SELECT 1 FROM webhook_events WHERE stripe_event_id = ${event.id}
    `;
    if (seen.length > 0) {
      return new Response("already processed", { status: 200 });
    }

    switch (event.type) {
      case "checkout.session.completed":
        await handleCheckoutCompleted(event.data.object);
        break;
      // .created arrives BEFORE checkout.session.completed — it is the first
      // signal that a subscription exists, not a duplicate of the checkout.
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await handleSubscriptionChange(event.data.object);
        break;
      case "invoice.payment_failed": {
        const invoice = event.data.object;
        const subId = invoice.parent?.subscription_details?.subscription;
        if (!subId) {
          console.error("invoice.payment_failed missing subscription", invoice.id);
          break;
        }
        // Same path as the subscription events, so the users row is ensured
        // before the subscription is written.
        const sub = await stripe.subscriptions.retrieve(
          typeof subId === "string" ? subId : subId.id,
        );
        await handleSubscriptionChange(sub);
        break;
      }
      default:
        // Not an error: the endpoint receives more event types than it handles.
        console.log(`Unhandled event type: ${event.type}`);
    }

    await sql`
      INSERT INTO webhook_events (stripe_event_id, type)
      VALUES (${event.id}, ${event.type})
      ON CONFLICT (stripe_event_id) DO NOTHING
    `;
  } catch (err) {
    console.error("handler failed:", event.id, event.type, err);
    // 500 - ask Stripe to try again. Something transient may have failed.
    return new Response("handler error", { status: 500 });
  }

  return new Response("ok", { status: 200 });
}
