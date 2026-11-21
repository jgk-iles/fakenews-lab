"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { usePostHog } from "@posthog/next";

/**
 * Captures the reader's return from Stripe Checkout, then strips ?checkout=
 * from the URL so a reload or a shared link doesn't count it again.
 *
 * `success` here means only that Stripe sent the reader back. The subscription
 * itself is `subscription_created`, sent by the Stripe webhook; access never
 * depends on this event.
 */
export default function CheckoutReturnTracker({
  outcome,
  slug,
}: {
  outcome: "success" | "canceled";
  slug: string;
}) {
  const posthog = usePostHog();
  const router = useRouter();
  const pathname = usePathname();
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    posthog.capture("checkout_returned", { outcome, slug });
    router.replace(pathname, { scroll: false });
  }, [posthog, router, pathname, outcome, slug]);

  return null;
}
