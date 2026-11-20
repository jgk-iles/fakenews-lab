import "server-only";

import { getCmsArticle, getCmsArticles } from "@/lib/cms";
import { SEED_ARTICLES, type Article } from "@/lib/seed-articles";

/**
 * Where the site's articles come from.
 *
 *   1. Sanity (lib/cms.ts): everything the newsroom service files on its
 *      schedule, plus anything edited by hand in the Studio.
 *   2. The eight seed articles (lib/seed-articles.ts), always present, so the
 *      site works with no CMS configured.
 *
 * On a slug clash the CMS wins, which lets an editor override a seed article
 * by publishing one with the same slug.
 *
 * The teaser/body split is unchanged: the front page gets articles with an
 * empty `body`, and only getArticle() (called by the gated article page)
 * returns the paid paragraphs.
 */

export type { Article };

/** All articles, newest first. Metadata + teaser only is what the front page needs. */
export async function getArticles(): Promise<Article[]> {
  const cms = await getCmsArticles();
  const cmsSlugs = new Set(cms.map((a) => a.slug));
  const seeds = SEED_ARTICLES.filter((a) => !cmsSlugs.has(a.slug));

  return [...cms, ...seeds].sort(
    (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt),
  );
}

export async function getArticle(slug: string): Promise<Article | undefined> {
  const fromCms = await getCmsArticle(slug);
  if (fromCms) return fromCms;
  return SEED_ARTICLES.find((a) => a.slug === slug);
}

export function formatPublished(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(iso));
}
