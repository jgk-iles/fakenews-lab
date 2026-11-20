/**
 * Renders an array of paragraphs. Used for both the free teaser and the paid
 * body, which is the point: the two are structurally identical, and the only
 * thing that decides whether the paid array is ever passed in is the
 * entitlement check in app/article/[slug]/page.tsx.
 */
export default function ArticleBody({ paragraphs }: { paragraphs: string[] }) {
  return (
    <>
      {paragraphs.map((p, i) => (
        <p key={i} className="prose">
          {p}
        </p>
      ))}
    </>
  );
}
