"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { usePostHog } from "@posthog/next";

/**
 * Captures the reader's return from Stripe Checkout, then strips ?checkout=
 * from the URL so a reload or a shared link doesn't count it again.
 *
 * `refetch` (default true) strips it with a router navigation, which re-renders
 * the page. /subscribe turns it off and uses history.replaceState instead, so
 * its "confirming your subscription" notice stays put rather than flipping back
 * to a Subscribe button before the webhook has landed.
 *
 * `success` here means only that Stripe sent the reader back. The subscription
 * itself is `subscription_created`, sent by the Stripe webhook; access never
 * depends on this event.
 */
export default function CheckoutReturnTracker({
  outcome,
  surface,
  slug,
  refetch = true,
}: {
  outcome: "success" | "canceled";
  surface: "paywall" | "subscribe_page";
  slug: string | null;
  refetch?: boolean;
}) {
  const posthog = usePostHog();
  const router = useRouter();
  const pathname = usePathname();
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    posthog.capture("checkout_returned", { outcome, checkout_surface: surface, slug });

    const params = new URLSearchParams(window.location.search);
    params.delete("checkout");
    const query = params.toString();
    const url = query ? `${pathname}?${query}` : pathname;
    if (refetch) router.replace(url, { scroll: false });
    else window.history.replaceState(null, "", url);
  }, [posthog, router, pathname, outcome, surface, slug, refetch]);

  return null;
}
