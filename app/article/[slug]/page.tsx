import { notFound } from "next/navigation";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import ArticleBody from "@/components/ArticleBody";
import ArticleReadTracker from "@/components/ArticleReadTracker";
import CheckoutReturnTracker from "@/components/CheckoutReturnTracker";
import Paywall from "@/components/Paywall";
import { formatPublished, getArticle } from "@/lib/articles";
import { getEntitlement } from "@/lib/entitlements";

/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  ★ THE GATE ★
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Every paid word on this site passes through this file.
 *
 * The rule it enforces: an unentitled reader's HTTP response does not contain
 * the article body. Not hidden behind CSS, not blurred, not collapsed — absent.
 * You can prove it with curl, and the README tells you how.
 *
 * That distinction is the entire difference between a paywall and a suggestion.
 * A client-side gate ships the text to the browser and asks it nicely not to
 * paint it, which means the article is one devtools panel away for anyone who
 * looks, and fully readable to anything that doesn't run JavaScript.
 */

// ─────────────────────────────────────────────────────────────────────────────
// WHY THIS LINE IS HERE
//
// `await auth()` reads request headers, which already opts this route into
// dynamic rendering — so strictly speaking this export is redundant today.
// It stays because the failure it prevents is silent and expensive: if this
// route were ever prerendered or cached, one reader's rendered HTML — body and
// all — gets served to everybody who asks for the URL.
//
// Being explicit costs one line. Finding out the other way costs an incident.
// ─────────────────────────────────────────────────────────────────────────────
export const dynamic = "force-dynamic";

// Deliberately no `generateStaticParams`. Adding it would prerender article
// pages at build time, when there is no reader and therefore no entitlement.

export default async function ArticlePage({
  params,
  searchParams,
}: PageProps<"/article/[slug]">) {
  const { slug } = await params;
  const { checkout } = await searchParams;
  const checkoutOutcome =
    checkout === "success" || checkout === "canceled" ? checkout : null;

  const article = await getArticle(slug);
  if (!article) notFound();

  // Two separate questions, answered in order, and worth keeping separate:
  //
  //   auth()           — WHO is this?        (Clerk)
  //   getEntitlement() — what may they READ? (your subscription mirror)
  //
  // Signed in is not the same as paid up. Conflating them is how "I subscribed
  // and it still won't let me in" tickets happen.
  const { userId } = await auth();
  const entitlement = await getEntitlement(userId);

  return (
    <article className="article">
      <span className="kicker">{article.section}</span>
      <h1 className="headline">{article.title}</h1>
      <p className="dek">{article.dek}</p>

      <p className="byline">
        By {article.byline}
        <span className="dot">·</span>
        {formatPublished(article.publishedAt)}
        <span className="dot">·</span>
        {article.readingMinutes} min read
      </p>

      <hr className="rule" />

      {/* Free. Everyone gets this, every time. */}
      <ArticleBody paragraphs={article.teaser} />

      {/*
        The gate itself.

        `article.body` is referenced in exactly one branch of this ternary. When
        the reader is not entitled, that branch never runs, the array is never
        read, and none of those paragraphs are serialised into the response.
      */}
      {entitlement.active ? (
        <>
          <ArticleBody paragraphs={article.body} />
          <ArticleReadTracker
            slug={article.slug}
            section={article.section}
            reading_minutes={article.readingMinutes}
            reason={entitlement.reason}
          />
        </>
      ) : (
        <Paywall reason={entitlement.reason} slug={article.slug} />
      )}

      {checkoutOutcome && (
        <CheckoutReturnTracker
          outcome={checkoutOutcome}
          surface="paywall"
          slug={article.slug}
        />
      )}

      <hr className="rule" />
      <Link href="/" className="back">
        ← Back to the front page
      </Link>

      {/*
        One event, two names. Which one fires is the single most useful signal
        on the site: the ratio between them is your paywall hit rate, and
        `reason` splits it into readers who need an account versus readers who
        have one and need to pay.
      */}
    </article>
  );
}
