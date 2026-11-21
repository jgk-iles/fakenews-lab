"use client";

import { useClerk } from "@clerk/nextjs";
import { usePostHog } from "@posthog/next";

export default function SignOut() {
  const { signOut } = useClerk();
  const posthog = usePostHog();

  async function handleSignOut() {
    posthog.capture("signed_out", { source: "masthead" });
    posthog.reset(); // Reset PostHog state for signed-out users
    await signOut({ redirectUrl: "/" });
  }

  return (
    <button onClick={handleSignOut} className="btn btn-quiet">
      Sign Out
    </button>
  );
}
