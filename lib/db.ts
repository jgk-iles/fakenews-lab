import "server-only";

import { neon } from "@neondatabase/serverless";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set");
}

export const sql = neon(process.env.DATABASE_URL);

export type SubscriptionRow = {
  stripe_subscription_id: string;
  clerk_user_id: string;
  status: string;
  price_id: string | null;
  current_period_end: Date | null;
  cancel_at_period_end: boolean;
};

export async function getSubscriptionForUser(
  clerkUserId: string,
): Promise<SubscriptionRow | null> {
  const rows = (await sql`
    SELECT
      stripe_subscription_id,
      clerk_user_id,
      status,
      price_id,
      current_period_end,
      cancel_at_period_end
    FROM subscriptions
    WHERE clerk_user_id = ${clerkUserId}
    ORDER BY created_at DESC
    LIMIT 1
  `) as SubscriptionRow[];
  return rows[0] ?? null;
}

export async function getStripeCustomerId(
  clerkUserId: string,
): Promise<string | null> {
  const rows = await sql`
    SELECT stripe_customer_id FROM users WHERE clerk_user_id = ${clerkUserId}
  `;
  return rows[0]?.stripe_customer_id ?? null;
}
