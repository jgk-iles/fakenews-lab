import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { getEntitlement } from "@/lib/entitlements";
import Masthead from "@/components/Masthead";
import PastDueBanner from "@/components/PastDueBanner";
import PostHogIdentify from "@/components/PostHogIdentify";
import { appearance, localization } from "@/lib/clerk-appearance";
import "./globals.css";
import { PostHogProvider, PostHogPageView } from "@posthog/next";

export const metadata: Metadata = {
  title: "The Daily Fabrication",
  description: "Entirely invented news, delivered with total confidence.",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { userId } = await auth();
  const entitlement = await getEntitlement(userId);
  const isPastDue = entitlement.reason === "past_due";

  return (
    <html lang="en">
      <body>
        <PostHogProvider
          clientOptions={{
            api_host: "/ingest",
            capture_pageleave: true,
            capture_performance: { web_vitals: true },
          }}
          bootstrapFlags
        >
          <PostHogPageView captureRouteTemplate />
          <ClerkProvider appearance={appearance} localization={localization}>
            <PostHogIdentify />
            <Masthead />
            {isPastDue && <PastDueBanner />}
            <main className="shell">{children}</main>
            <footer className="footer">
              <p>
                The Daily Fabrication — a learning substrate. Every article is
                invented. So is the subscription.
              </p>
            </footer>
          </ClerkProvider>
        </PostHogProvider>
      </body>
    </html>
  );
}
