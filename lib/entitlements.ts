/**
 * ★ THE SEAM ★
 *
 * The only place in the application that decides whether a reader may see
 * paid content. Pages and components ask this function and do what it says.
 *
 * It reads the local subscription mirror that the Stripe webhook keeps up to
 * date. It never calls the Stripe API: it runs on every article view.
 *
 * It returns a reason as well as a boolean so the paywall can show the right
 * message, and so `paywall_shown` events can be split by reason in analytics.
 *
 * `past_due` is granted access as a grace period (Chapter 9, §9.4) while
 * Stripe retries the card. Stripe moves the subscription to `canceled` or
 * `unpaid` once its retries are exhausted.
 */

import "server-only";

import { sql } from "@/lib/db";
import type { Entitlement } from "@/lib/entitlement-shared";

export type { Entitlement, EntitlementReason } from "@/lib/entitlement-shared";

const ENTITLED_STATUSES = new Set(["active", "trialing"]);
const GRACE_PERIOD_STATUSES = new Set(["past_due"]);

export async function getEntitlement(
  userId: string | null,
): Promise<Entitlement> {
  // Not signed in. No lookup needed, and no database round-trip wasted on the
  // large majority of traffic to a news site, which is logged out.
  if (!userId) {
    return { active: false, reason: "signed_out" };
  }

  let rows;
  try {
    // Prefer a row that grants access, so an older good subscription is not
    // hidden by a newer one in a bad state (Chapter 8, §8.2).
    rows = await sql`
      SELECT status
      FROM subscriptions
      WHERE clerk_user_id = ${userId}
      ORDER BY (status IN ('active', 'trialing', 'past_due')) DESC, created_at DESC
      LIMIT 1
    `;
  } catch (err) {
    console.error("entitlement lookup failed", err);
    return { active: false, reason: "lookup_failed" };
  }

  if (rows.length === 0) {
    return { active: false, reason: "no_subscription" };
  }

  const sub = rows[0];

  if (ENTITLED_STATUSES.has(sub.status)) {
    return { active: true, reason: "active" };
  }

  if (GRACE_PERIOD_STATUSES.has(sub.status)) {
    return { active: true, reason: "past_due" };
  }

  // Every other Stripe status (canceled, unpaid, incomplete, incomplete_expired,
  // paused) means no access. Map them all to one reason: PAYWALL_COPY only has
  // copy for the reasons in the union.
  return { active: false, reason: "canceled" };
}
