/**
 * Minimal Sanity HTTP client for the newsroom: one query, one create.
 * Uses a write token (Editor role). This token never goes near the website.
 */

const API_VERSION = "v2025-02-19";

export type SanityConfig = {
  projectId: string;
  dataset: string;
  token: string;
};

export function sanityConfigFromEnv(): SanityConfig {
  const projectId = process.env.SANITY_PROJECT_ID;
  const token = process.env.SANITY_WRITE_TOKEN;
  if (!projectId) throw new Error("SANITY_PROJECT_ID is not set");
  if (!token) throw new Error("SANITY_WRITE_TOKEN is not set");
  return { projectId, dataset: process.env.SANITY_DATASET ?? "production", token };
}

function base(cfg: SanityConfig, kind: "query" | "mutate"): URL {
  return new URL(
    `https://${cfg.projectId}.api.sanity.io/${API_VERSION}/data/${kind}/${cfg.dataset}`,
  );
}

export async function sanityQuery<T>(
  cfg: SanityConfig,
  groq: string,
  params: Record<string, unknown> = {},
): Promise<T> {
  const url = base(cfg, "query");
  url.searchParams.set("query", groq);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(`$${key}`, JSON.stringify(value));
  }
  const res = await fetch(url, { headers: { Authorization: `Bearer ${cfg.token}` } });
  if (!res.ok) throw new Error(`Sanity query failed: ${res.status} ${await res.text()}`);
  return ((await res.json()) as { result: T }).result;
}

export async function sanityCreate(
  cfg: SanityConfig,
  doc: Record<string, unknown> & { _id: string; _type: string },
): Promise<void> {
  const url = base(cfg, "mutate");
  url.searchParams.set("returnIds", "true");
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ mutations: [{ create: doc }] }),
  });
  if (!res.ok) throw new Error(`Sanity create failed: ${res.status} ${await res.text()}`);
}
