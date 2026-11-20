import "server-only";

import { createPostHog } from "@posthog/next";

export const { getPostHog } = createPostHog({
  options: { host: process.env.NEXT_PUBLIC_POSTHOG_HOST },
});
