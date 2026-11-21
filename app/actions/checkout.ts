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
import {
  isSubscribeSource,
  subscribeHref,
  type SubscribeEntry,
} from "@/lib/subscribe-shared";

/**
 * Where checkout was started from, which decides where Stripe sends the reader
 * back to and what attribution is stamped on the subscription.
 *
 * - `paywall`: the Subscribe button on an article's paywall. Returns to the
 *   article.
 * - `subscribe_page`: the plan card on /subscribe. Returns to /subscribe with
 *   the reader's original entry (masthead, a paywall's Learn more, or direct)
 *   intact.
 */
export type CheckoutOrigin =
  | { surface: "paywall"; slug: string }
  | { surface: "subscribe_page"; entry: SubscribeEntry };

/** Normalised attribution, as sent to PostHog and stored in Stripe metadata. */
type Attribution = {
  checkout_surface: CheckoutOrigin["surface"];
  /** How the reader arrived. For `paywall` checkouts this is always `paywall`. */
  entry_source: SubscribeEntry["source"];
  /** The article involved, if any: the paywalled one, or the one Learn more came from. */
  slug: string | null;
};

export async function startCheckout(origin: CheckoutOrigin) {
  const { userId } = await auth();
  if (!userId) throw new Error("not signed in");

  // Server actions are public endpoints, so check the argument: the slug ends
  // up in Stripe's redirect URLs.
  const attribution = await validateOrigin(origin);

  // Never sell a second subscription to someone who already has access. The
  // paywall can't reach here in that state, but /subscribe is open to everyone.
  const entitlement = await getEntitlement(userId);
  if (entitlement.active) redirect("/account");

  const priceId = process.env.STRIPE_PRICE_ID;
  if (!priceId) throw new Error("STRIPE_PRICE_ID is not set");

  const user = await currentUser();
  const email = user?.primaryEmailAddress?.emailAddress;

  const siteOrigin = (await headers()).get("origin") ?? "http://localhost:3000";

  // Reuse this reader's Stripe customer if they've been here before.
  const existingCustomerId = await getUsableCustomerId(userId);

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price: priceId, quantity: 1 }],

    customer: existingCustomerId,
    customer_email: existingCustomerId ? undefined : email,

    // ★ THE IMPORTANT LINE ★
    client_reference_id: userId,

    // Belt and braces: also stamp it on the subscription itself, alongside
    // where the reader came from, so the webhook's `subscription_created` (and
    // Stripe's own dashboard) can attribute the sale without a join.
    subscription_data: {
      metadata: { clerk_user_id: userId, ...attributionMetadata(attribution) },
    },

    // Marked so the return is distinguishable from an ordinary visit.
    success_url: `${siteOrigin}${returnPath(attribution, "success")}`,
    cancel_url: `${siteOrigin}${returnPath(attribution, "canceled")}`,
  });

  await captureCheckoutStarted(userId, attribution, entitlement.reason, priceId, session.id);
  redirect(session.url!);
}

async function validateOrigin(origin: CheckoutOrigin): Promise<Attribution> {
  async function checkSlug(slug: unknown): Promise<string> {
    if (typeof slug !== "string" || !(await getArticle(slug))) {
      throw new Error(`unknown article: ${String(slug)}`);
    }
    return slug;
  }

  if (origin?.surface === "paywall") {
    const slug = await checkSlug(origin.slug);
    return { checkout_surface: "paywall", entry_source: "paywall", slug };
  }

  if (origin?.surface === "subscribe_page") {
    const { source, slug } = origin.entry ?? {};
    if (!isSubscribeSource(source)) throw new Error(`unknown source: ${String(source)}`);
    return {
      checkout_surface: "subscribe_page",
      entry_source: source,
      slug: slug == null ? null : await checkSlug(slug),
    };
  }

  throw new Error("unknown checkout origin");
}

// Built from the validated attribution, never from the raw argument.
function returnPath(a: Attribution, outcome: "success" | "canceled") {
  return a.checkout_surface === "paywall"
    ? `/article/${a.slug}?checkout=${outcome}`
    : subscribeHref({ source: a.entry_source, slug: a.slug }, { checkout: outcome });
}

// Stripe metadata values are strings, and an empty one deletes the key.
function attributionMetadata(a: Attribution): Record<string, string> {
  return {
    checkout_surface: a.checkout_surface,
    entry_source: a.entry_source,
    ...(a.slug ? { entry_slug: a.slug } : {}),
  };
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
  attribution: Attribution,
  reason: string,
  priceId: string,
  checkoutSessionId: string,
) {
  try {
    const posthog = await getPostHog();
    await posthog.captureImmediate({
      event: "checkout_started",
      distinctId: userId,
      properties: {
        ...attribution,
        reason,
        price_id: priceId,
        stripe_checkout_session_id: checkoutSessionId,
      },
    });
  } catch (err) {
    console.error("failed to capture checkout_started", checkoutSessionId, err);
  }
}
