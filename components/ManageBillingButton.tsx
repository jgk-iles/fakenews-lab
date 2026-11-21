"use client";

import { useTransition } from "react";
import { openBillingPortal } from "@/app/actions/billing";

/**
 * ★ SEAM ★  Stripe Billing Portal entry point.
 *
 * WHAT YOU BUILD HERE
 *
 * The Billing Portal is the highest-leverage thing in the whole Stripe
 * integration relative to the effort: one API call, and Stripe hosts card
 * updates, plan changes, invoice history, and cancellation for you. Building
 * any of that yourself is weeks of work and a compliance surface you don't want.
 *
 *     "use server";
 *     export async function openBillingPortal() {
 *       const { userId } = await auth();
 *       const customerId = await getStripeCustomerId(userId);  // your mirror
 *       const session = await stripe.billingPortal.sessions.create({
 *         customer: customerId,
 *         return_url: `${origin}/account`,
 *       });
 *       redirect(session.url);
 *     }
 *
 * This is also where you meet the reason webhooks are non-negotiable. A reader
 * can cancel inside the portal, on Stripe's domain, and never come back to your
 * site. Nothing in your application observes it happening. The only way you
 * learn about it is `customer.subscription.updated` arriving at your webhook —
 * which is why entitlement has to be driven by webhook state rather than by
 * anything a user does while on your pages.
 */
export default function ManageBillingButton() {
  const [isPending, startTransition] = useTransition();

  // In a transition so the action's redirect() to Stripe is a navigation,
  // not an uncaught NEXT_REDIRECT.
  function onClick() {
    startTransition(() => openBillingPortal());
  }

  return (
    <button className="btn btn-solid btn-lg" onClick={onClick} disabled={isPending}>
      {isPending ? "Opening billing…" : "Manage billing"}
    </button>
  );
}
