"use client";

import { useLayoutEffect } from "react";
import { usePostHog } from "@posthog/next";

/**
 * Lets the traffic simulator in simulator/ send real events through posthog-js,
 * and tags everything it sends so it can be filtered out again.
 *
 * Only active in `next dev`, or when NEXT_PUBLIC_SIMULATOR_ENABLED=true (e.g. a
 * preview deployment), and only for a browser carrying the simulator's
 * `sim_run` cookie. For everyone else this renders nothing and does nothing.
 *
 * What it changes, for simulator browsers only:
 *  - opt_out_useragent_filter: posthog-js silently drops every event from a
 *    headless/automated browser. With this set, events go through and carry
 *    `$browser_type: "bot"` instead.
 *  - request_batching off: each event is sent as it happens, so nothing is
 *    still queued when a bot closes its browser.
 *  - super properties `synthetic`, `sim_run`, `sim_persona` on every event.
 *  - session recording stays off unless the run asked for it (`sim_replay`),
 *    so bots don't use up the replay quota.
 *  - window.__simPosthog, so the simulator can read feature flag variants.
 *
 * A layout effect, so it runs before PostHogPageView's (passive) effect sends
 * the first $pageview.
 */
const ENABLED =
  process.env.NODE_ENV === "development" ||
  process.env.NEXT_PUBLIC_SIMULATOR_ENABLED === "true";

function readCookie(name: string): string | undefined {
  const match = document.cookie
    .split("; ")
    .find((c) => c.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : undefined;
}

export default function SimulatorTag() {
  const posthog = usePostHog();

  useLayoutEffect(() => {
    if (!ENABLED || !posthog) return;
    const run = readCookie("sim_run");
    if (!run) return;

    posthog.set_config({ opt_out_useragent_filter: true, request_batching: false });
    posthog.register({
      synthetic: true,
      sim_run: run,
      sim_persona: readCookie("sim_persona") ?? "unknown",
    });
    if (readCookie("sim_replay") !== "1") posthog.stopSessionRecording();
    (window as unknown as { __simPosthog: typeof posthog }).__simPosthog = posthog;
  }, [posthog]);

  return null;
}
