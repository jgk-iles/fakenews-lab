"use client";

import { useState } from "react";
import { useClerk, useUser } from "@clerk/nextjs";

const PROVIDER_NAMES: Record<string, string> = {
  google: "Google",
  apple: "Apple",
  x: "X",
};

/**
 * The account page's "Sign-in & security" panel. Readers sign up without a
 * password, so this is where they find out they can add one, or a passkey.
 *
 * Reads the live Clerk user on the client so the rows update the moment
 * something is added, with no page reload.
 */
export default function SignInMethods() {
  const { user, isLoaded } = useUser();
  const clerk = useClerk();
  const [passkeyState, setPasskeyState] = useState<"idle" | "busy" | "error">("idle");

  if (!isLoaded || !user) return null;

  // Opens Clerk's own profile modal on its Security tab, which handles the
  // password form (and asks for an email code first if the session is old).
  function openSecurity() {
    clerk.openUserProfile({ __experimental_startPath: "/security" });
  }

  // One tap: the browser's own passkey prompt, no modal in between.
  async function addPasskey() {
    setPasskeyState("busy");
    try {
      await user!.createPasskey();
      await user!.reload();
      setPasskeyState("idle");
    } catch (err) {
      // Dismissing the browser prompt also lands here; treat that as a no-op.
      const cancelled = (err as Error)?.name === "NotAllowedError";
      setPasskeyState(cancelled ? "idle" : "error");
    }
  }

  const connected = user.externalAccounts.map(
    (a) => PROVIDER_NAMES[a.provider] ?? a.provider,
  );
  const passkeys = user.passkeys.length;

  return (
    <section className="methods" aria-labelledby="methods-heading">
      <h2 id="methods-heading" className="methods-heading">
        Sign-in &amp; security
      </h2>

      <ul className="methods-list">
        <li>
          <div>
            <strong>Email code</strong>
            <span>{user.primaryEmailAddress?.emailAddress}</span>
          </div>
          <span className="pill pill-on">On</span>
        </li>

        <li>
          <div>
            <strong>Password</strong>
            <span>
              {user.passwordEnabled
                ? "Set. Use it instead of an email code."
                : "Optional. Not needed with an email code or passkey."}
            </span>
          </div>
          <button className="btn btn-quiet" onClick={openSecurity}>
            {user.passwordEnabled ? "Change" : "Set a password"}
          </button>
        </li>

        <li>
          <div>
            <strong>Passkeys</strong>
            <span>
              {passkeyState === "error"
                ? "That didn't work. Try again, or use another device."
                : passkeys
                  ? `${passkeys} saved. Sign in with your face, fingerprint or device PIN.`
                  : "Sign in with your face, fingerprint or device PIN."}
            </span>
          </div>
          <button
            className="btn btn-quiet"
            onClick={addPasskey}
            disabled={passkeyState === "busy"}
          >
            {passkeyState === "busy" ? "Waiting…" : "Add a passkey"}
          </button>
        </li>

        {connected.length > 0 && (
          <li>
            <div>
              <strong>Connected accounts</strong>
              <span>{connected.join(", ")}</span>
            </div>
            <button className="btn btn-quiet" onClick={openSecurity}>
              Manage
            </button>
          </li>
        )}
      </ul>
    </section>
  );
}
