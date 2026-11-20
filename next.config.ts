import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // ───────────────────────────────────────────────────────────────────────────
  // DO NOT ENABLE `cacheComponents` HERE WITHOUT READING THIS
  //
  // Cache Components (Partial Prerendering) is opt-in in Next 16. It is a good
  // feature and the wrong default for a paywalled site, for two reasons:
  //
  // 1. With it OFF (where we are), reading request data — which `await auth()`
  //    does — opts a route into dynamic rendering. Every article render happens
  //    per-request, with that reader's entitlement. That is the behaviour a
  //    paywall requires.
  //
  //    With it ON, reading request data no longer makes a route dynamic. Next
  //    instead shows a validation insight suggesting you wrap the read in
  //    <Suspense> or cache it with `use cache`. Follow that suggestion on the
  //    article page and you cache a rendered article — body included — and hand
  //    it to everyone who asks for the URL. It is a one-line mistake with no
  //    error, no warning, and no symptom until someone notices the paywall
  //    isn't working.
  //
  // 2. Enabling it also REMOVES the `export const dynamic = "force-dynamic"`
  //    escape hatch that app/article/[slug]/page.tsx relies on as a backstop.
  //
  // None of which makes PPR wrong — a real newsroom wants a cached shell around
  // an uncached body, because the front page is 90% of the traffic. It is just
  // a thing to adopt deliberately, with the gate proven first, not on day one
  // while you're learning the billing layer.
  // ───────────────────────────────────────────────────────────────────────────

  // PostHog's endpoints end in a slash (/e/, /flags/). Without this, Next
  // 308-redirects /ingest/e/ to /ingest/e and the event POSTs never arrive.
  skipTrailingSlashRedirect: true,

  async rewrites() {
    return [
      { source: "/ingest/static/:path*", destination: "https://eu-assets.i.posthog.com/static/:path*" },
      { source: "/ingest/:path*",        destination: "https://eu.i.posthog.com/:path*" },
    ];
  },

};

export default nextConfig;
