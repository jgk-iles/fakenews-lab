"use client";

import Link from "next/link";
import { SignInButton } from "@clerk/nextjs";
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
  // Back to this article after signing in from the modal, instead of the
  // front-page fallback.
  const returnTo = `/article/${slug}`;
  const needsAccount = reason === "signed_out";
  // Signed-in readers who'd be asked to pay can read the full pitch first.
  // Signed-out readers' main CTA already goes there, so they get a sign-in
  // link instead. Not offered when the lookup failed: there's nothing to sell.
  const offersLearnMore = !needsAccount && reason !== "lookup_failed";

  useEffect(() => {
    if (reason === "lookup_failed") return;
    posthog.capture("paywall_shown", { slug, reason });
  }, [posthog, slug, reason]);

  function onSubscribe() {
    // This event is the denominator of your conversion rate. Fire it before
    // navigating away, not after — the redirect to Stripe will unload the page.

    posthog.capture("subscribe_clicked", { slug, reason, source: "paywall" });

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
          // Signed out: show the offer, not an account wall. The landing page
          // asks for an account only once they choose to pay.
          <Link
            href={subscribeHref({ source: "paywall", slug })}
            className="btn btn-solid btn-lg"
            onClick={() =>
              posthog.capture("subscribe_clicked", { slug, reason, source: "paywall" })
            }
          >
            {copy.cta}
          </Link>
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

        {needsAccount && (
          <p className="paywall-more">
            Already a subscriber?{" "}
            <SignInButton
              mode="modal"
              forceRedirectUrl={returnTo}
              signUpForceRedirectUrl={returnTo}
            >
              <button
                className="link-button"
                onClick={() =>
                  posthog.capture("auth_modal_opened", { mode: "sign_in", source: "paywall", slug })
                }
              >
                Sign in
              </button>
            </SignInButton>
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
