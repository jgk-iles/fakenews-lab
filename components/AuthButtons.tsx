"use client";

import { usePathname } from "next/navigation";
import { SignInButton } from "@clerk/nextjs";
import { usePostHog } from "@posthog/next";

/**
 * Where the reader goes after finishing the modal: back to the page they
 * opened it on (an article, usually), rather than Clerk's front-page
 * fallback. The auth pages themselves send readers home.
 */
function useReturnTo() {
  const pathname = usePathname();
  return /^\/sign-(in|up)(\/|$)/.test(pathname) ? "/" : pathname;
}

/**
 * The masthead's sign-in button, with a funnel event. (Its Subscribe button is
 * a plain link to /subscribe, in Masthead.tsx.)
 *
 * Since sign-in and sign-up moved into Clerk modals there is no pageview for
 * either step, so opening the modal has to be captured explicitly. Clerk's
 * button wrappers still run the child's own onClick before opening the modal.
 */
export function MastheadSignIn() {
  const posthog = usePostHog();
  const returnTo = useReturnTo();
  return (
    <SignInButton mode="modal" forceRedirectUrl={returnTo} signUpForceRedirectUrl={returnTo}>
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
