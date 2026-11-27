import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import CheckoutReturnTracker from "@/components/CheckoutReturnTracker";
import SubscribePlan from "@/components/SubscribePlan";
import { getArticle } from "@/lib/articles";
import { getEntitlement } from "@/lib/entitlements";
import { parseSubscribeEntry } from "@/lib/subscribe-shared";

export const metadata: Metadata = { title: "Subscribe · The Daily Fabrication" };

/**
 * The subscription landing page. Reached from the masthead's Subscribe button
 * (?source=masthead) and from a paywall's Learn more link
 * (?source=paywall&slug=…). Anything else counts as `direct`.
 *
 * Dynamic because it reads auth(); it shows a different action per
 * entitlement, so it must never be cached across readers either.
 */
export const dynamic = "force-dynamic";

export default async function SubscribePage({ searchParams }: PageProps<"/subscribe">) {
  const params = await searchParams;
  const entry = parseSubscribeEntry(params);
  const checkout = params.checkout;
  const checkoutOutcome =
    checkout === "success" || checkout === "canceled" ? checkout : null;

  const { userId } = await auth();
  const [entitlement, article] = await Promise.all([
    getEntitlement(userId),
    entry.slug ? getArticle(entry.slug) : null,
  ]);
  // A slug that doesn't name an article is dropped, not trusted.
  const checkedEntry = article ? entry : { ...entry, slug: null };

  return (
    <div className="subscribe">
      <section className="subscribe-pitch">
        <span className="kicker">Subscribe</span>
        <h1 className="auth-headline">All the news that isn&apos;t, in full.</h1>
        <ul className="auth-points">
          <li>
            <strong>Every article, unlocked.</strong> Read past the fold on
            every story, from Politics to Culture.
          </li>
          <li>
            <strong>New stories daily.</strong> Our newsroom files fresh
            fabrications several times a day.
          </li>
          <li>
            <strong>Read anywhere.</strong> Your subscription follows your
            account across devices.
          </li>
          <li>
            <strong>Cancel any time.</strong> Manage or cancel from your account
            page in two clicks. No phone calls.
          </li>
        </ul>

        {article && (
          <p className="subscribe-return">
            <Link href={`/article/${article.slug}`}>
              ← Back to “{article.title}”
            </Link>
          </p>
        )}
      </section>

      <SubscribePlan
        reason={entitlement.reason}
        entry={checkedEntry}
        confirming={checkoutOutcome === "success" && !entitlement.active}
      />

      {checkoutOutcome && (
        <CheckoutReturnTracker
          outcome={checkoutOutcome}
          surface="subscribe_page"
          slug={checkedEntry.slug}
          refetch={false}
        />
      )}
    </div>
  );
}
