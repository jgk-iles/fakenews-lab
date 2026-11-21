import "server-only";

import type { Article } from "@/lib/seed-articles";

/**
 * Read-only Sanity client for the app.
 *
 * Plain `fetch` against Sanity's HTTP query API rather than an SDK: two GROQ
 * queries is all the app needs, and going through `fetch` means Next's data
 * cache (`next.revalidate`) applies to each request.
 *
 * ─── WHY THE DATASET MUST BE PRIVATE ─────────────────────────────────────────
 *
 * The article body is the paid product. If the Sanity dataset is public,
 * anyone can run `*[_type == "article"].body` against the API and read every
 * paywalled paragraph without going near this site, and the gate in
 * app/article/[slug]/page.tsx stops meaning anything. So the dataset is
 * private, and every query carries SANITY_API_READ_TOKEN, a server-only Viewer
 * token (the name the Vercel Sanity integration uses). There is no
 * NEXT_PUBLIC_ version of it, on purpose.
 *
 * ─── WHAT HAPPENS WHEN IT ISN'T CONFIGURED OR IS DOWN ────────────────────────
 *
 * The CMS is optional. Without SANITY_PROJECT_ID the site serves only the seed
 * articles, and if Sanity errors or times out we log it and do the same. A
 * CMS outage costs the newest stories, not the whole front page.
 */

const API_VERSION = "v2025-02-19";

/** How long (seconds) a CMS response may be reused. New articles show up within this. */
const REVALIDATE_SECONDS = 60;

// SANITY_API_* is what the Vercel Sanity integration sets; the plain names
// work for local .env files.
const projectId = process.env.SANITY_API_PROJECT_ID ?? process.env.SANITY_PROJECT_ID;
const dataset = process.env.SANITY_API_DATASET ?? process.env.SANITY_DATASET ?? "production";
const token = process.env.SANITY_API_READ_TOKEN;

export const cmsConfigured = Boolean(projectId);

/** Card fields only. `body` is deliberately not fetched for the front page. */
const CARD_FIELDS = `
  "slug": slug.current,
  title, dek, section, byline, publishedAt, readingMinutes, teaser
`;

const LIST_QUERY = `*[_type == "article" && defined(slug.current)]
  | order(publishedAt desc) [0...50] { ${CARD_FIELDS} }`;

const ONE_QUERY = `*[_type == "article" && slug.current == $slug][0] {
  ${CARD_FIELDS}, body
}`;

async function query<T>(groq: string, params: Record<string, string> = {}): Promise<T | null> {
  if (!projectId) return null;

  const url = new URL(
    `https://${projectId}.api.sanity.io/${API_VERSION}/data/query/${dataset}`,
  );
  url.searchParams.set("query", groq);
  url.searchParams.set("perspective", "published");
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(`$${key}`, JSON.stringify(value));
  }

  try {
    const res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      next: { revalidate: REVALIDATE_SECONDS, tags: ["cms-articles"] },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      console.error(`[cms] Sanity query failed: ${res.status} ${await res.text()}`);
      return null;
    }
    const json = (await res.json()) as { result: T };
    return json.result ?? null;
  } catch (err) {
    console.error("[cms] Sanity unreachable:", err);
    return null;
  }
}

type CmsArticle = Omit<Article, "body"> & { body?: string[] | null };

/** Drop anything half-filled (e.g. a draft someone published with no teaser). */
function isComplete(a: CmsArticle | null): a is CmsArticle {
  return Boolean(
    a?.slug && a.title && a.publishedAt && Array.isArray(a.teaser) && a.teaser.length > 0,
  );
}

function normalise(a: CmsArticle): Article {
  return {
    ...a,
    dek: a.dek ?? "",
    section: a.section ?? "News",
    byline: a.byline ?? "Staff Reporter",
    readingMinutes: a.readingMinutes ?? 3,
    body: a.body ?? [],
  };
}

/**
 * Front-page list from the CMS. Every returned Article has `body: []`, because
 * the query never asks for it.
 */
export async function getCmsArticles(): Promise<Article[]> {
  const rows = await query<CmsArticle[]>(LIST_QUERY);
  return (rows ?? []).filter(isComplete).map(normalise);
}

/** One full article, body included, for the gated article page. */
export async function getCmsArticle(slug: string): Promise<Article | null> {
  const row = await query<CmsArticle | null>(ONE_QUERY, { slug });
  return isComplete(row) ? normalise(row) : null;
}
