"use client";
import { useEffect } from "react";
import { useAuth, useUser } from "@clerk/nextjs";
import { usePostHog } from "@posthog/next";

export default function PostHogIdentify() {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const { user } = useUser();
  const posthog = usePostHog();
  const email = user?.primaryEmailAddress?.emailAddress;

  useEffect(() => {
    // Only identify the user if Clerk is loaded
    if (!isLoaded) return;

    if (isSignedIn) {
      // Identify the user in PostHog with their userId and email
      posthog.identify(userId, { email });
    } else if (posthog.get_distinct_id()?.startsWith("user_")) {
      posthog.reset(); // Reset PostHog state for signed-out users
    }
  }, [isLoaded, isSignedIn, userId, email, posthog]);

  return null; // This component does not render anything
}
