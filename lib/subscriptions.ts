import "server-only";

import type Stripe from "stripe";
import { sql } from "@/lib/db";
import { stripe } from "@/lib/stripe";
import { getPostHog } from "./posthog-server";

export async function upsertSubscription(
  sub: Stripe.Subscription,
  clerkUserId: string,
) {
  // current period_end lives on the ITEM, not the subscription.
  const item = sub.items.data[0];

  // Stripe timestamps are SECONDS. Date wants MILLISECONDS.
  const periodEnd = item?.current_period_end
    ? new Date(item.current_period_end * 1000)
    : null;

  const customerId =
    typeof sub.customer === "string" ? sub.customer : sub.customer.id;

  await sql`
    INSERT INTO subscriptions (
      stripe_subscription_id, clerk_user_id, stripe_customer_id,
      status, price_id, current_period_end, cancel_at_period_end, updated_at
    ) VALUES (
      ${sub.id}, ${clerkUserId}, ${customerId},
      ${sub.status}, ${item?.price.id ?? null}, ${periodEnd},
      ${sub.cancel_at_period_end},
      now()
    )
    ON CONFLICT (stripe_subscription_id) DO UPDATE SET
      status                = EXCLUDED.status,
      price_id              = EXCLUDED.price_id,
      current_period_end    = EXCLUDED.current_period_end,
      cancel_at_period_end  = EXCLUDED.cancel_at_period_end,
      updated_at            = now()
`;
}

/**
 * Guarantees the users row exists before any subscription references it.
 *
 * subscriptions.clerk_user_id has a FOREIGN KEY to users, so a subscription
 * cannot be written for a user we have no row for. Stripe delivers
 * customer.subscription.created BEFORE checkout.session.completed — reliably,
 * by 100-700ms on this account — so the subscription handler cannot assume the
 * checkout handler has already run.
 *
 * Module-private: only the handlers below call it.
 */
async function ensureUserRow(
  clerkUserId: string,
  stripeCustomerId: string,
  email?: string | null,
) {
  await sql`
    INSERT INTO users (clerk_user_id, stripe_customer_id, email)
    VALUES (${clerkUserId}, ${stripeCustomerId}, ${email ?? null})
    ON CONFLICT (clerk_user_id) DO UPDATE SET
      stripe_customer_id = EXCLUDED.stripe_customer_id,
      -- never let a later event with no email blank out one we already have
      email              = COALESCE(EXCLUDED.email, users.email)
  `;
}

async function resolveClerkUserId(
  sub: Stripe.Subscription,
  session?: Stripe.Checkout.Session,
): Promise<string | null> {
  // 1. Checkout sessions carry it directly.
  if (session?.client_reference_id) return session.client_reference_id;

  // 2. We stamped it on the subscription via subscription_data.metadata.
  //    NOTE: the key is snake_case — it must match exactly what
  //    app/actions/checkout.ts writes in subscription_data.metadata.
  if (sub.metadata?.clerk_user_id) return sub.metadata.clerk_user_id;

  // 3. Fall back to the customer mapping we've already stored.
  const customerId =
    typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const rows = await sql`
    SELECT clerk_user_id
    FROM users
    WHERE stripe_customer_id = ${customerId}
  `;
  return rows[0]?.clerk_user_id ?? null;
}

export async function handleCheckoutCompleted(
  session: Stripe.Checkout.Session,
) {
  const clerkUserId = session.client_reference_id;

  if (!clerkUserId) {
    console.error("checkout session missing client_reference_id", session.id);
    return;
  }

  const customerId =
    typeof session.customer === "string"
      ? session.customer
      : session.customer?.id;
  if (!customerId) {
    console.error("checkout session missing customer ID", session.id);
    return;
  }

  // Record the mapping. This is the join between Clerk and Stripe.
  await ensureUserRow(clerkUserId, customerId, session.customer_details?.email);

  if (session.mode !== "subscription" || !session.subscription) return;

  // Re-fetch rather than trusting the payload
  const subId =
    typeof session.subscription === "string"
      ? session.subscription
      : session.subscription.id;
  const sub = await stripe.subscriptions.retrieve(subId);

  await upsertSubscription(sub, clerkUserId);

  // Extract interesting fields for PostHog.
  const amount_total = session.amount_total ?? null;
  const currency = session.currency ?? null;
  const product_id = sub.items.data[0]?.price.product ?? null;
  const price_id = sub.items.data[0]?.price.id ?? null;

  const posthog = await getPostHog();
  try {
    await posthog.captureImmediate({
      event: "subscription_created",
      distinctId: clerkUserId,
      properties: {
        stripe_subscription_id: sub.id,
        stripe_customer_id: customerId,
        amount_total,
        currency,
        product_id,
        price_id,
        // Stamped by app/actions/checkout.ts; absent on older subscriptions.
        checkout_surface: sub.metadata?.checkout_surface ?? null,
        entry_source: sub.metadata?.entry_source ?? null,
        slug: sub.metadata?.entry_slug ?? null,
        $set: { subscription_status: sub.status },
      },
    });
  } catch (error) {
    console.error("Failed to capture subscription_created event", session.id, error);
  }
}

export async function handleSubscriptionChange(sub: Stripe.Subscription) {
  const clerkUserId = await resolveClerkUserId(sub);
  if (!clerkUserId) {
    console.error("unattributable subscription", sub.id);
    return;
  }

  const fresh = await stripe.subscriptions.retrieve(sub.id);

  const customerId =
    typeof fresh.customer === "string" ? fresh.customer : fresh.customer.id;

  // This handler can run BEFORE handleCheckoutCompleted has created the users
  // row, so it cannot rely on that row already existing. Without this the
  // insert below violates the foreign key.
  await ensureUserRow(clerkUserId, customerId);

  await upsertSubscription(fresh, clerkUserId);
  await setSubscriptionStatus(clerkUserId, fresh.status);
}

// Keeps a `subscription_status` person property in step with the mirror, so
// funnels and retention can be split by it. A `$set` event updates the person
// without adding a funnel event (and, unlike identify(), without an $identify).
// Analytics never fails the webhook: Stripe would retry the whole event.
async function setSubscriptionStatus(clerkUserId: string, status: string) {
  try {
    const posthog = await getPostHog();
    await posthog.captureImmediate({
      event: "$set",
      distinctId: clerkUserId,
      properties: { $set: { subscription_status: status } },
    });
  } catch (error) {
    console.error("Failed to set subscription_status", clerkUserId, error);
  }
}
