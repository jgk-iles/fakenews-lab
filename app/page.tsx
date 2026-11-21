import ArticleCard from "@/components/ArticleCard";
import { getArticles } from "@/lib/articles";

/**
 * The front page.
 *
 * Headlines and teasers are public so readers can reach the paywall.
 *
 * Note: this page is rendered dynamically because `<ClerkProvider>` in the
 * root layout reads request headers. That prevents an otherwise static page
 * from being served directly from a CDN.
 *
 * To avoid that cost, move the provider closer to the routes that need it or
 * use Cache Components. For now, the priority is to get the paywall working.
 * See next.config.ts for why PPR is not enabled yet.
 */
export default async function Home() {
  const articles = await getArticles();
  const [lead, ...rest] = articles;

  return (
    <>
      <div className="edition">
        <span>Late Edition</span>
        <span>Entirely Invented</span>
      </div>

      <ArticleCard article={lead} lead />

      <div className="grid">
        {rest.map((article) => (
          <ArticleCard key={article.slug} article={article} />
        ))}
      </div>
    </>
  );
}
