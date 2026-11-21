// app/checkout-test/page.tsx
import { notFound } from "next/navigation";
import { startCheckout } from "@/app/actions/checkout";
import { getArticles } from "@/lib/articles";

export default async function CheckoutTestPage() {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  const checkout = startCheckout.bind(null, {
    surface: "paywall",
    slug: (await getArticles())[0].slug,
  });

  return (
    <main>
      <h1>Checkout test</h1>
      <form action={checkout}>
        <button type="submit">Start another checkout</button>
      </form>
    </main>
  );
}
