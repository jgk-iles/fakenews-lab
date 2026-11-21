"use client";

import { SignInButton, SignUpButton } from "@clerk/nextjs";
import { usePostHog } from "@posthog/next";

/**
 * The masthead's signed-out buttons, with funnel events.
 *
 * Since sign-in and sign-up moved into Clerk modals there is no pageview for
 * either step, so opening the modal has to be captured explicitly. Clerk's
 * button wrappers still run the child's own onClick before opening the modal.
 */
export function MastheadSignIn() {
  const posthog = usePostHog();
  return (
    <SignInButton mode="modal">
      <button
        className="btn btn-quiet"
        onClick={() =>
          posthog.capture("auth_modal_opened", { mode: "sign_in", source: "masthead" })
        }
      >
        Sign in
      </button>
    </SignInButton>
  );
}

export function MastheadSubscribe() {
  const posthog = usePostHog();
  return (
    <SignUpButton mode="modal">
      <button
        className="btn btn-solid"
        onClick={() => {
          posthog.capture("subscribe_clicked", { source: "masthead", reason: "signed_out" });
          posthog.capture("auth_modal_opened", { mode: "sign_up", source: "masthead" });
        }}
      >
        Subscribe
      </button>
    </SignUpButton>
  );
}
