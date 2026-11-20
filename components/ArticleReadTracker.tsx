"use client";

import { useEffect } from "react";
import { usePostHog } from "@posthog/next";

export default function ArticleReadTracker({
  slug,
  section,
  reading_minutes,
  reason,
}: {
  slug: string;
  section: string;
  reading_minutes: number;
  reason: string;
}) {
  const posthog = usePostHog();

  useEffect(() => {
    // Fire the read event when the component mounts
    posthog.capture("article_read", { slug, section, reading_minutes, reason });
  }, [slug, section, reading_minutes, reason, posthog]);

  return null; // This component doesn't render anything
}
