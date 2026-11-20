export type EntitlementReason =
  /** No signed-in user at all. */
  | "signed_out"
  /** Signed in, but has never subscribed. */
  | "no_subscription"
  /** Signed in, subscription exists and is good. */
  | "active"
  /** Signed in, subscription exists but payment is failing. */
  | "past_due"
  /** Signed in, subscription has ended or is in any other non-entitled state. */
  | "canceled"
  /** The subscription lookup errored. Access is denied, but the reader is not asked to pay. */
  | "lookup_failed";

export type Entitlement = {
  active: boolean;
  reason: EntitlementReason;
};

/**
 * Reader-facing copy for each denial reason. Kept next to the reasons so that
 * adding a state forces you to decide what it says out loud.
 */
export const PAYWALL_COPY: Record<
  EntitlementReason,
  { heading: string; detail: string; cta: string }
> = {
  signed_out: {
    heading: "Continue reading",
    detail:
      "Subscribe for unlimited access to every article, or sign in if you already have an account.",
    cta: "Subscribe",
  },
  no_subscription: {
    heading: "This article is for subscribers",
    detail:
      "You're signed in, but you don't have an active subscription yet. Subscribe to read this and everything else.",
    cta: "Subscribe",
  },
  past_due: {
    heading: "There's a problem with your payment",
    detail:
      "We couldn't take your most recent payment. Update your card to restore access.",
    cta: "Update payment method",
  },
  canceled: {
    heading: "Your subscription has ended",
    detail: "Resubscribe to pick up where you left off.",
    cta: "Resubscribe",
  },
  active: {
    heading: "",
    detail: "",
    cta: "",
  },
  lookup_failed: {
    heading: "Something went wrong",
    detail: "We couldn't determine your subscription status. Please try again later.",
    cta: "Retry",
  },
};
