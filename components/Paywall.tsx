"use client";

import Link from "next/link";
import { SignUpButton } from "@clerk/nextjs";
import { PAYWALL_COPY, type EntitlementReason } from "@/lib/entitlement-shared";
import { useEffect, useTransition } from "react";
import { usePostHog } from "@posthog/next";
import { startCheckout } from "@/app/actions/checkout";
import { PRICE_LINE, subscribeHref } from "@/lib/subscribe-shared";

/**
 * Paywall presentation only: the server must withhold the paid article body.
 * Never gate real text with CSS hiding or blur.
 *
 * The CTA calls startCheckout(slug), an authenticated server action that creates
 * a Stripe subscription Checkout session with client_reference_id set to the
 * Clerk userId and success/cancel URLs pointing back to the article.
 *
 * In the verified checkout.session.completed webhook, use client_reference_id
 * to credit the user and store the Stripe customer ID for later billing events.
 * Never grant access based on the success redirect alone.
 */
export default function Paywall({
  reason,
  slug,
}: {
  reason: EntitlementReason;
  slug: string;
}) {
  const posthog = usePostHog();
  const [isPending, startTransition] = useTransition();
  const copy = PAYWALL_COPY[reason];
  // Back to this article after signing up (or in) from the modal, instead of
  // the front-page fallback, so the reader can go straight on to subscribe.
  const returnTo = `/article/${slug}`;
  const needsAccount = reason === "signed_out";
  // Readers who'd be asked to pay can read the full pitch first. Not offered
  // when the lookup failed: there's nothing to sell them, just a retry.
  const offersLearnMore = reason !== "lookup_failed";

  useEffect(() => {
    if (reason === "lookup_failed") return;
    posthog.capture("paywall_shown", { slug, reason });
  }, [posthog, slug, reason]);

  function onSubscribe() {
    // This event is the denominator of your conversion rate. Fire it before
    // navigating away, not after — the redirect to Stripe will unload the page.

    // Signed out: the surrounding <SignUpButton mode="modal"> opens the sign-up modal. It
    // still runs this handler first, and startCheckout would throw without a
    // user, so stop here.
    posthog.capture("subscribe_clicked", { slug, reason, source: "paywall" });
    if (needsAccount) {
      posthog.capture("auth_modal_opened", { mode: "sign_up", source: "paywall", slug });
      return;
    }

    // Inside a transition, so the action's redirect() to Stripe is handled as
    // a navigation. Called bare, it surfaces as an uncaught NEXT_REDIRECT.
    startTransition(() => startCheckout({ surface: "paywall", slug }));
  }

  function onRetry() {
    window.location.reload();
  }

  return (
    <aside className="paywall" aria-labelledby="paywall-heading">
      <div className="paywall-fade" aria-hidden="true" />

      <div className="paywall-inner">
        <span className="kicker">Subscribers only</span>
        <h2 id="paywall-heading">{copy.heading}</h2>
        <p className="paywall-detail">{copy.detail}</p>

        {needsAccount ? (
          <SignUpButton
            mode="modal"
            forceRedirectUrl={returnTo}
            signInForceRedirectUrl={returnTo}
          >
            <button className="btn btn-solid btn-lg" onClick={onSubscribe}>
              {copy.cta}
            </button>
          </SignUpButton>
        ) : (
          <button
            className="btn btn-solid btn-lg"
            onClick={reason === "lookup_failed" ? onRetry : onSubscribe}
            disabled={isPending}
          >
            {isPending ? "Opening checkout…" : copy.cta}
          </button>
        )}

        {offersLearnMore && (
          <p className="paywall-more">
            <Link href={subscribeHref({ source: "paywall", slug })}>
              Learn more
            </Link>{" "}
            about subscribing
          </p>
        )}

        <p className="paywall-fineprint">
          {PRICE_LINE}{" "}
          <span className="debug">
            (reason: <code>{reason}</code>)
          </span>
        </p>
      </div>
    </aside>
  );
}
