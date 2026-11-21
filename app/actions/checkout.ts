"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth, currentUser } from "@clerk/nextjs/server";
import Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { getStripeCustomerId } from "@/lib/db";
import { getArticle } from "@/lib/articles";
import { getEntitlement } from "@/lib/entitlements";
import { getPostHog } from "@/lib/posthog-server";

export async function startCheckout(slug: string) {
  const { userId } = await auth();
  if (!userId) throw new Error("not signed in");

  // Server actions are public endpoints, so check the argument: the slug ends
  // up in Stripe's redirect URLs.
  if (!(await getArticle(slug))) throw new Error(`unknown article: ${slug}`);

  const priceId = process.env.STRIPE_PRICE_ID;
  if (!priceId) throw new Error("STRIPE_PRICE_ID is not set");

  const user = await currentUser();
  const email = user?.primaryEmailAddress?.emailAddress;

  const origin = (await headers()).get("origin") ?? "http://localhost:3000";

  // Reuse this reader's Stripe customer if they've been here before.
  const existingCustomerId = await getUsableCustomerId(userId);

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price: priceId, quantity: 1 }],

    customer: existingCustomerId,
    customer_email: existingCustomerId ? undefined : email,

    // ★ THE IMPORTANT LINE ★
    client_reference_id: userId,

    // Belt and braces: also stamp it on the subscription itself.
    subscription_data: {
      metadata: { clerk_user_id: userId },
    },

    success_url: `${origin}/article/${slug}?checkout=success`,
    // Marked so the return is distinguishable from an ordinary article visit.
    cancel_url: `${origin}/article/${slug}?checkout=canceled`,
  });

  await captureCheckoutStarted(userId, slug, priceId, session.id);
  redirect(session.url!);
}

// A stored customer ID can go stale: the customer was deleted, or the row was
// written by an environment using a different Stripe account. Passing a missing
// customer to Checkout throws, so fall back to a fresh customer instead. The
// webhook's ensureUserRow then overwrites the stale ID with the new one.
async function getUsableCustomerId(userId: string): Promise<string | undefined> {
  const stored = await getStripeCustomerId(userId);
  if (!stored) return undefined;

  try {
    const customer = await stripe.customers.retrieve(stored);
    return customer.deleted ? undefined : stored;
  } catch (err) {
    if (
      err instanceof Stripe.errors.StripeInvalidRequestError &&
      err.code === "resource_missing"
    ) {
      console.warn("stored Stripe customer not found, creating a new one", stored);
      return undefined;
    }
    throw err;
  }
}

// Sent from the server, after Stripe has actually created the session, so it
// counts checkouts rather than clicks (`subscribe_clicked` is the click).
// Awaited before redirect(), which ends the action; a failure is logged and
// never blocks the reader from paying.
async function captureCheckoutStarted(
  userId: string,
  slug: string,
  priceId: string,
  checkoutSessionId: string,
) {
  try {
    const [posthog, entitlement] = await Promise.all([
      getPostHog(),
      getEntitlement(userId),
    ]);
    await posthog.captureImmediate({
      event: "checkout_started",
      distinctId: userId,
      properties: {
        slug,
        reason: entitlement.reason,
        price_id: priceId,
        stripe_checkout_session_id: checkoutSessionId,
      },
    });
  } catch (err) {
    console.error("failed to capture checkout_started", checkoutSessionId, err);
  }
}
