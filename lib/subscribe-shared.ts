/**
 * How a reader reached /subscribe, carried in the URL so it survives the
 * sign-up modal and the round trip to Stripe Checkout:
 *
 *   /subscribe?source=masthead
 *   /subscribe?source=paywall&slug=<article>
 *
 * Tracking model. Every event in the subscribe funnel carries the same keys:
 *
 *   entry_source      how the reader reached /subscribe (masthead | paywall | direct)
 *   slug              the article involved, if any
 *   checkout_surface  where checkout was started (paywall | subscribe_page)
 *   reason            the entitlement reason at the time
 *
 *   subscribe_page_viewed  client  entry_source, slug, reason, confirming
 *   subscribe_clicked      client  source=subscribe_page (or paywall), + the above
 *   checkout_started       server  checkout_surface, entry_source, slug, reason
 *   checkout_returned      client  outcome, checkout_surface, slug
 *   subscription_created   webhook checkout_surface, entry_source, slug, read
 *                                  back from Stripe subscription metadata
 *
 * Client-safe: imported by the page, the paywall and the checkout action.
 * The slug is only shape-checked here; the server checks it names a real
 * article before it goes anywhere near Stripe.
 */

export const SUBSCRIBE_SOURCES = ["masthead", "paywall", "direct"] as const;
export type SubscribeSource = (typeof SUBSCRIBE_SOURCES)[number];

export type SubscribeEntry = {
  source: SubscribeSource;
  /** The article whose paywall sent the reader here, if any. */
  slug: string | null;
};

/** One line, shared by the paywall and the landing page so they never disagree. */
export const PRICE_LINE = "£6 a month. Cancel any time.";

const SLUG_SHAPE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function isSubscribeSource(value: unknown): value is SubscribeSource {
  return (SUBSCRIBE_SOURCES as readonly unknown[]).includes(value);
}

export function parseSubscribeEntry(params: {
  source?: string | string[];
  slug?: string | string[];
}): SubscribeEntry {
  const source = first(params.source);
  const slug = first(params.slug);
  return {
    source: isSubscribeSource(source) ? source : "direct",
    slug: slug && SLUG_SHAPE.test(slug) ? slug : null,
  };
}

export function subscribeHref(
  entry: SubscribeEntry,
  extra?: Record<string, string>,
): string {
  const params = new URLSearchParams();
  if (entry.source !== "direct") params.set("source", entry.source);
  if (entry.slug) params.set("slug", entry.slug);
  for (const [k, v] of Object.entries(extra ?? {})) params.set(k, v);
  const query = params.toString();
  return query ? `/subscribe?${query}` : "/subscribe";
}
