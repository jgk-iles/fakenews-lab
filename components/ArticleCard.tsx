import Link from "next/link";
import { formatPublished, type Article } from "@/lib/articles";

/**
 * Front-page card. Deliberately takes the whole Article but only ever reads
 * metadata and `teaser[0]` — `body` is not touched on this page.
 */
export default function ArticleCard({
  article,
  lead = false,
}: {
  article: Article;
  lead?: boolean;
}) {
  return (
    <article className={lead ? "card card-lead" : "card"}>
      <span className="kicker">{article.section}</span>

      <h2 className="card-title">
        <Link href={`/article/${article.slug}`}>{article.title}</Link>
      </h2>

      <p className="card-dek">{article.dek}</p>
      <p className="card-teaser">{article.teaser[0]}</p>

      <p className="byline">
        By {article.byline}
        <span className="dot">·</span>
        {formatPublished(article.publishedAt)}
        <span className="dot">·</span>
        {article.readingMinutes} min read
      </p>
    </article>
  );
}
