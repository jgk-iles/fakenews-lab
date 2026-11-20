import Link from "next/link";
import { auth, currentUser } from "@clerk/nextjs/server";
import ManageBillingButton from "@/components/ManageBillingButton";
import SignInMethods from "@/components/SignInMethods";
import { getEntitlement } from "@/lib/entitlements";
import { getStripeCustomerId } from "@/lib/db";

/**
 * The account page. Also dynamic — it reads request data via auth().
 *
 * Reports what the entitlement seam says, and links to the Stripe Billing
 * Portal for readers who have a Stripe customer.
 */
export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const { userId } = await auth();

  if (!userId) {
    return (
      <div className="account">
        <h1 className="headline">Your account</h1>
        <p className="prose">
          You&apos;re not signed in.{" "}
          <Link href="/">Back to the front page</Link>.
        </p>
      </div>
    );
  }

  const [user, entitlement, customerId] = await Promise.all([
    currentUser(),
    getEntitlement(userId),
    // getEntitlement already reports a failed lookup; don't crash the page too.
    getStripeCustomerId(userId).catch(() => null),
  ]);

  return (
    <div className="account">
      <h1 className="headline">Your account</h1>

      <dl className="kv">
        <dt>Signed in as</dt>
        <dd>{user?.primaryEmailAddress?.emailAddress ?? "—"}</dd>

        <dt>Clerk user id</dt>
        <dd>
          <code>{userId}</code>
        </dd>

        <dt>Subscription</dt>
        <dd>
          <span
            className={entitlement.active ? "pill pill-on" : "pill pill-off"}
          >
            {entitlement.active ? "Active" : "Not active"}
          </span>{" "}
          <code>{entitlement.reason}</code>
        </dd>
      </dl>

      {/*
        TODO(you): once subscriptions exist, show plan, price, renewal date and
        cancel_at_period_end here — all of it read from your local mirror, not
        from a live Stripe API call. This page should render fine when Stripe is
        down.
      */}

      {/*
        The portal needs a Stripe customer, which only exists after a first
        checkout. Readers who have never subscribed do that from a paywall.
      */}
      {customerId ? (
        <ManageBillingButton />
      ) : (
        <p className="hint">
          You haven&apos;t subscribed yet. Open any article to subscribe.
        </p>
      )}

      <SignInMethods />
    </div>
  );
}
