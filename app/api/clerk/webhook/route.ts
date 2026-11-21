import { createHash } from "node:crypto";
import { verifyWebhook, type UserWebhookEvent } from "@clerk/nextjs/webhooks";
import type { NextRequest } from "next/server";
import { getPostHog } from "@/lib/posthog-server";

/**
 * Clerk → PostHog: the funnel's `signed_up` step.
 *
 * Sent from here rather than the browser because the webhook is the one place
 * that sees every new account exactly once, whichever way it was created: the
 * modal, the fallback /sign-up page, an OAuth round-trip, or the dashboard.
 * The client only ever sees "now signed in", and $identify fires on every
 * sign-in, so it cannot tell a new reader from a returning one.
 *
 * The event's distinct id is the Clerk user id, the same id PostHogIdentify
 * passes to posthog.identify(), so it lands on the person that the reader's
 * anonymous history is merged into.
 *
 * Clerk (Svix) retries failed deliveries. The event uuid is derived from the
 * user id and the timestamp is the account's creation time, so a retry or a
 * dashboard replay produces an identical event that PostHog deduplicates.
 *
 * Endpoint: /api/clerk/webhook, subscribed to `user.created`. Signing secret
 * in CLERK_WEBHOOK_SIGNING_SECRET (read by verifyWebhook).
 */
export async function POST(req: NextRequest) {
  let evt;
  try {
    evt = await verifyWebhook(req);
  } catch (err) {
    console.error("clerk webhook verification failed:", err);
    return new Response("verification failed", { status: 400 });
  }

  if (evt.type !== "user.created") {
    return new Response("ignored", { status: 200 });
  }

  const user = evt.data;
  const method = signupMethod(user.external_accounts, user.password_enabled);
  const signedUpAt = new Date(user.created_at);

  try {
    const posthog = await getPostHog();
    await posthog.captureImmediate({
      event: "signed_up",
      distinctId: user.id,
      uuid: uuidFrom(`signed_up:${user.id}`),
      timestamp: signedUpAt,
      properties: {
        method,
        $set: {
          email: primaryEmail(user),
        },
        $set_once: {
          signup_method: method,
          signed_up_at: signedUpAt.toISOString(),
        },
      },
    });
  } catch (err) {
    // 500 so Svix retries; the deterministic uuid keeps retries from doubling up.
    console.error("failed to capture signed_up", user.id, err);
    return new Response("capture failed", { status: 500 });
  }

  return new Response("ok", { status: 200 });
}

// The payload shared by user.created and user.updated.
type UserJSON = Exclude<UserWebhookEvent, { type: "user.deleted" }>["data"];

/**
 * How the account was created. An OAuth sign-up carries an external account
 * (provider "oauth_google" etc.). Otherwise the reader gave an email address
 * and verified it with a code, optionally setting a password at the same time.
 * Passkeys can only be added after sign-up, so they never appear here.
 */
function signupMethod(
  externalAccounts: UserJSON["external_accounts"],
  passwordEnabled: boolean,
): string {
  const provider = externalAccounts[0]?.provider;
  if (provider) return provider.replace(/^oauth_/, "");
  return passwordEnabled ? "password" : "email_code";
}

function primaryEmail(user: UserJSON): string | null {
  const primary = user.email_addresses.find(
    (e) => e.id === user.primary_email_address_id,
  );
  return (primary ?? user.email_addresses[0])?.email_address ?? null;
}

/** A stable RFC 4122-shaped UUID (v5 layout) from an arbitrary string. */
function uuidFrom(input: string): string {
  const h = createHash("sha1").update(input).digest();
  h[6] = (h[6] & 0x0f) | 0x50;
  h[8] = (h[8] & 0x3f) | 0x80;
  const hex = h.subarray(0, 16).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
