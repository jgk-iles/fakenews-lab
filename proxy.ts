import { clerkMiddleware } from "@clerk/nextjs/server";
import { postHogMiddleware } from "@posthog/next";

// Next 16 allows a single proxy file, so PostHog runs inside Clerk's handler.
// It seeds the anonymous-ID cookie; the /ingest rewrite to PostHog's EU host
// stays in next.config.ts (the package's `proxy: true` defaults to the US host).
const posthog = postHogMiddleware();

export default clerkMiddleware(async (_auth, req) => posthog(req));

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
