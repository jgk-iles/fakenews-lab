"use client";

import Link from "next/link";
import { useEffect, useTransition } from "react";
import { SignUpButton } from "@clerk/nextjs";
import { usePostHog } from "@posthog/next";
import { startCheckout } from "@/app/actions/checkout";
import ManageBillingButton from "@/components/ManageBillingButton";
import type { EntitlementReason } from "@/lib/entitlement-shared";
import { PRICE_LINE, subscribeHref, type SubscribeEntry } from "@/lib/subscribe-shared";

/**
 * The plan card on /subscribe: one action, chosen by entitlement.
 *
 *   signed_out       → sign-up modal, back here with the entry intact
 *   no_subscription,
 *   canceled         → Stripe Checkout, back here with the entry intact
 *   active           → nothing to buy; link to the account page
 *   past_due         → Billing Portal, to fix the card
 *   lookup_failed    → retry; never ask someone to pay when we can't tell
 *
 * Events (the full model is in lib/subscribe-shared.ts):
 *   subscribe_page_viewed  on mount, with how the reader got here
 *   subscribe_clicked      on the main CTA, source=subscribe_page
 *   auth_modal_opened      when that CTA opens sign-up
 */
export default function SubscribePlan({
  reason,
  entry,
  confirming,
}: {
  reason: EntitlementReason;
  entry: SubscribeEntry;
  /** Back from a successful checkout, but the webhook hasn't landed yet. */
  confirming: boolean;
}) {
  const posthog = usePostHog();
  const [isPending, startTransition] = useTransition();
  const eventProps = {
    reason,
    entry_source: entry.source,
    slug: entry.slug,
  };

  useEffect(() => {
    posthog.capture("subscribe_page_viewed", {
      reason,
      entry_source: entry.source,
      slug: entry.slug,
      confirming,
    });
    // One view per render of the page state, not per re-render.
  }, [posthog, reason, entry.source, entry.slug, confirming]);

  function onSubscribe() {
    posthog.capture("subscribe_clicked", { ...eventProps, source: "subscribe_page" });
    if (reason === "signed_out") {
      // The surrounding <SignUpButton> opens the modal after this handler.
      posthog.capture("auth_modal_opened", { mode: "sign_up", source: "subscribe_page" });
      return;
    }
    startTransition(() => startCheckout({ surface: "subscribe_page", entry }));
  }

  return (
    <div className="plan">
      <span className="kicker">The Daily Fabrication</span>
      <p className="plan-price">
        £6<span> / month</span>
      </p>
      <p className="plan-detail">Every article, every edition, on every device.</p>

      {confirming ? (
        <p className="plan-status" role="status">
          Payment received. We&apos;re confirming your subscription with the bank,
          which usually takes a few seconds.{" "}
          <a href={subscribeHref(entry)}>Refresh</a> to check.
        </p>
      ) : reason === "active" ? (
        <>
          <p className="plan-status">You&apos;re already a subscriber. Thank you.</p>
          <Link href="/account" className="btn btn-quiet btn-lg">
            Your account
          </Link>
        </>
      ) : reason === "past_due" ? (
        <>
          <p className="plan-status">
            You&apos;re subscribed, but your last payment failed. Update your card
            to keep reading.
          </p>
          <ManageBillingButton />
        </>
      ) : reason === "lookup_failed" ? (
        <>
          <p className="plan-status">
            We couldn&apos;t check your subscription just now. Please try again.
          </p>
          <button className="btn btn-quiet btn-lg" onClick={() => window.location.reload()}>
            Retry
          </button>
        </>
      ) : reason === "signed_out" ? (
        <SignUpButton
          mode="modal"
          forceRedirectUrl={subscribeHref(entry)}
          signInForceRedirectUrl={subscribeHref(entry)}
        >
          <button className="btn btn-solid btn-lg plan-cta" onClick={onSubscribe}>
            Subscribe
          </button>
        </SignUpButton>
      ) : (
        <button
          className="btn btn-solid btn-lg plan-cta"
          onClick={onSubscribe}
          disabled={isPending}
        >
          {isPending
            ? "Opening checkout…"
            : reason === "canceled"
              ? "Resubscribe"
              : "Subscribe"}
        </button>
      )}

      <p className="paywall-fineprint">
        {PRICE_LINE}{" "}
        <span className="debug">
          (reason: <code>{reason}</code>)
        </span>
      </p>
    </div>
  );
}
