"use client";
import { useEffect } from "react";
import { useAuth, useUser } from "@clerk/nextjs";
import { usePostHog } from "@posthog/next";

// An account younger than this on its first identify is a sign-up, which the
// Clerk webhook reports as `signed_up`; anything older is a returning sign-in.
const NEW_ACCOUNT_MS = 10 * 60 * 1000;

export default function PostHogIdentify() {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const { user } = useUser();
  const posthog = usePostHog();
  const email = user?.primaryEmailAddress?.emailAddress;
  const createdAt = user?.createdAt?.getTime();

  useEffect(() => {
    // Only identify the user if Clerk is loaded
    if (!isLoaded) return;

    if (isSignedIn) {
      // Wait for the user object so the sign-up check below has createdAt.
      if (user?.id !== userId || createdAt === undefined) return;

      // This browser's PostHog identity is still anonymous (or someone else's),
      // so the reader has just signed in here. Checked before identify(),
      // which changes it; on later renders it already matches and nothing fires.
      const freshSignIn = posthog.get_distinct_id() !== userId;

      // Identify the user in PostHog with their userId and email
      posthog.identify(userId, { email });

      if (freshSignIn && Date.now() - createdAt > NEW_ACCOUNT_MS) {
        posthog.capture("signed_in");
      }
    } else if (posthog.get_distinct_id()?.startsWith("user_")) {
      // Signed out somewhere other than the masthead button (e.g. the
      // UserButton menu, or the session ended), which reset nothing.
      posthog.capture("signed_out", { source: "other" });
      posthog.reset(); // Reset PostHog state for signed-out users
    }
  }, [isLoaded, isSignedIn, userId, user?.id, email, createdAt, posthog]);

  return null; // This component does not render anything
}
