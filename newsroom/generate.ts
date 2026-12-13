/**
 * The Daily Fabrication newsroom.
 *
 * Runs on a schedule (.github/workflows/newsroom.yml), asks Claude to write
 * one new satirical article in the paper's house style, and files it in Sanity,
 * where the website picks it up within a minute.
 *
 *   node generate.ts               write and publish one article
 *   node generate.ts --count 3     write and publish three
 *   node generate.ts --dry-run     write one and print it; nothing is uploaded
 *
 * Env: ANTHROPIC_API_KEY, SANITY_PROJECT_ID, SANITY_DATASET, SANITY_WRITE_TOKEN,
 * and optionally NEWSROOM_MODEL.
 */

import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { parseArgs } from "node:util";
import { z } from "zod";

import { SEED_ARTICLES, type Article } from "../lib/seed-articles.ts";
import { sanityConfigFromEnv, sanityCreate, sanityQuery, type SanityConfig } from "./sanity.ts";

// Haiku: the cheapest current model, at roughly a tenth of a cent per article.
// Set NEWSROOM_MODEL (e.g. claude-sonnet-5-5) for sharper jokes at ~20x the cost.
const MODEL = process.env.NEWSROOM_MODEL ?? "claude-haiku-5-5";

/** The paper's desks, and who writes for each. Keeps bylines consistent with the seed articles. */
const DESKS: Record<string, string[]> = {
  Politics: ["Marguerite Ashby"],
  Business: ["Tobias Renner"],
  Technology: ["Dr Wren Oyelaran"],
  Science: ["Dr Wren Oyelaran"],
  Culture: ["Colm Devereux"],
};
const SECTIONS = Object.keys(DESKS);

// ─── What Claude returns ─────────────────────────────────────────────────────
// Structured outputs guarantee the shape. Paragraph counts are asked for in the
// prompt and checked afterwards in validate(), because structured outputs
// don't enforce array lengths.
const Draft = z.object({
  title: z.string().describe("Headline, Title Case, under 110 characters."),
  dek: z.string().describe("One-sentence standfirst under the headline."),
  teaser: z.array(z.string()).describe("Exactly 2 opening paragraphs. Free to read."),
  body: z.array(z.string()).describe("5 to 8 further paragraphs. Paywalled."),
});
type Draft = z.infer<typeof Draft>;

// ─── Prompt ──────────────────────────────────────────────────────────────────

function example(a: Article): string {
  return [
    `<example section="${a.section}">`,
    `HEADLINE: ${a.title}`,
    `DEK: ${a.dek}`,
    "",
    "TEASER:",
    ...a.teaser,
    "",
    "BODY:",
    ...a.body,
    "</example>",
  ].join("\n");
}

const SYSTEM = `You write for The Daily Fabrication, a satirical newspaper whose masthead reads "Entirely Invented". Every story is fiction and the readers know it.

The house style, which the examples show:
- Deadpan. Written exactly like a straight broadsheet news report; the joke is never announced, and nobody in the story knows they are in a comedy.
- The humour comes from bureaucratic, corporate and institutional absurdity, precise numbers, and small damning details (a consultation advertised inside a locked building; a figure internal emails call "the number we agreed to say").
- Quotes from invented officials, experts and bystanders do much of the work. Give them full names and plausible titles.
- British English and British settings by default, though any country is fine if it suits the story.
- The final paragraph is short and lands the story with a dry, understated kicker.

Hard rules. These keep the paper satire rather than misinformation:
- Everyone and everything named is invented: people, companies, councils, products, villages, studies. Never name a real living person, real company, real brand, real political party or real organisation, even in passing.
- Never write about real or recognisable current events, disasters, deaths, crimes, elections, wars, medical or health claims, or anything a reader could mistake for genuine breaking news or act on.
- No cruelty: the targets are institutions, systems and self-importance, never groups of people for who they are.
- No sexual content, slurs or graphic violence.

Two published articles, to show the voice and length:

${SEED_ARTICLES.slice(0, 2).map(example).join("\n\n")}`;

function brief(section: string, today: string, recentHeadlines: string[]): string {
  return `Write today's ${section} story. Today's date is ${today}.

Pick a fresh premise. It must not repeat or closely resemble any of these headlines the paper has already run:
${recentHeadlines.map((h) => `- ${h}`).join("\n")}

Give a headline, a one-sentence dek, exactly 2 teaser paragraphs (free to read, they set up the premise), and 5 to 8 body paragraphs (paywalled, they develop and escalate it). Each paragraph is one to three sentences, like the examples.`;
}

// ─── Picking the desk ────────────────────────────────────────────────────────

/** The section that has gone longest without a story, so coverage rotates. */
function nextSection(recent: { section: string }[]): string {
  const lastSeen = new Map<string, number>();
  recent.forEach((a, i) => {
    if (!lastSeen.has(a.section)) lastSeen.set(a.section, i);
  });
  // A section never seen wins outright; otherwise the one seen furthest back.
  return [...SECTIONS].sort(
    (a, b) => (lastSeen.get(b) ?? Infinity) - (lastSeen.get(a) ?? Infinity),
  )[0];
}

// ─── Writing ─────────────────────────────────────────────────────────────────

const client = new Anthropic();

function validate(d: Draft): string | null {
  if (d.teaser.length < 1 || d.teaser.length > 3) return `teaser has ${d.teaser.length} paragraphs`;
  if (d.body.length < 4 || d.body.length > 10) return `body has ${d.body.length} paragraphs`;
  if (!d.title.trim() || d.title.length > 160) return "bad headline";
  if ([...d.teaser, ...d.body].some((p) => !p.trim())) return "empty paragraph";
  return null;
}

async function write(section: string, recentHeadlines: string[]): Promise<Draft> {
  const today = new Date().toISOString().slice(0, 10);

  const MAX_ATTEMPTS = 4;
  let feedback = "";

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const response = await client.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: "medium", format: zodOutputFormat(Draft) },
      system: SYSTEM,
      messages: [{ role: "user", content: brief(section, today, recentHeadlines) + feedback }],
    });

    // A declined request just gets another go with a fresh premise; if both
    // attempts are declined the run fails and the next scheduled one retries.
    if (response.stop_reason === "refusal") {
      console.warn(`attempt ${attempt}: model declined (${response.stop_details?.category ?? "no category"}), retrying`);
      continue;
    }
    if (response.stop_reason === "max_tokens") {
      console.warn(`attempt ${attempt}: hit max_tokens, retrying`);
      continue;
    }

    const draft = response.parsed_output;
    const problem = draft ? validate(draft) : "no parsed output";
    if (draft && !problem) {
      console.log(
        `wrote "${draft.title}" (${response.model}, ${response.usage.input_tokens} in / ${response.usage.output_tokens} out)`,
      );
      return draft;
    }
    console.warn(`attempt ${attempt}: rejected draft (${problem}), retrying`);
    feedback = `\n\nYour previous draft was rejected: ${problem}. Return exactly 2 teaser paragraphs and 5 to 8 body paragraphs, each as its own separate array item (never one item containing several paragraphs).`;
  }
  throw new Error(`no usable draft after ${MAX_ATTEMPTS} attempts`);
}

// ─── Filing ──────────────────────────────────────────────────────────────────

function slugify(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[£$€]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .split("-")
    .slice(0, 10)
    .join("-");
}

/** Seed slugs, plus every slug filed during this run. */
const takenSlugs = new Set(SEED_ARTICLES.map((a) => a.slug));

async function uniqueSlug(cfg: SanityConfig | null, title: string): Promise<string> {
  const base = slugify(title) || "untitled";
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? base : `${base}-${n}`;
    if (takenSlugs.has(candidate)) continue;
    const exists =
      cfg &&
      (await sanityQuery<boolean>(
        cfg,
        `count(*[_type == "article" && slug.current == $slug]) > 0`,
        { slug: candidate },
      ));
    if (!exists) {
      takenSlugs.add(candidate);
      return candidate;
    }
  }
}

function readingMinutes(d: Draft): number {
  const words = [d.dek, ...d.teaser, ...d.body].join(" ").split(/\s+/).length;
  return Math.max(2, Math.round(words / 200));
}

// ─── Main ────────────────────────────────────────────────────────────────────

type Recent = { title: string; section: string };

async function main() {
  const { values } = parseArgs({
    options: {
      count: { type: "string", default: "1" },
      "dry-run": { type: "boolean", default: false },
    },
  });
  const count = Math.max(1, Math.min(10, Number(values.count) || 1));
  const dryRun = values["dry-run"];

  const cfg = dryRun && !process.env.SANITY_WRITE_TOKEN ? null : sanityConfigFromEnv();

  // Newest first: what the CMS has published, then the seed articles.
  const recent: Recent[] = cfg
    ? await sanityQuery<Recent[]>(
        cfg,
        `*[_type == "article"] | order(publishedAt desc) [0...60] { title, section }`,
      )
    : [];
  recent.push(
    ...[...SEED_ARTICLES]
      .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
      .map(({ title, section }) => ({ title, section })),
  );

  for (let i = 0; i < count; i++) {
    const section = nextSection(recent);
    const desk = DESKS[section];
    const byline = desk[Math.floor(Math.random() * desk.length)];

    console.log(`[${i + 1}/${count}] ${section} desk (${byline})`);
    const draft = await write(section, recent.map((r) => r.title));

    const article: Article = {
      slug: await uniqueSlug(cfg, draft.title),
      title: draft.title,
      dek: draft.dek,
      section,
      byline,
      publishedAt: new Date().toISOString(),
      readingMinutes: readingMinutes(draft),
      teaser: draft.teaser,
      body: draft.body,
    };

    if (dryRun || !cfg) {
      console.log(JSON.stringify(article, null, 2));
    } else {
      await sanityCreate(cfg, {
        _id: `article-${article.slug}`,
        _type: "article",
        ...article,
        slug: { _type: "slug", current: article.slug },
        origin: { _type: "origin", source: "newsroom", model: MODEL },
      });
      console.log(`filed /article/${article.slug}`);
    }

    recent.unshift({ title: article.title, section });
  }
}

main().catch((err) => {
  if (err instanceof Anthropic.AuthenticationError) {
    console.error("Anthropic rejected the API key (ANTHROPIC_API_KEY).");
  } else if (err instanceof Anthropic.RateLimitError) {
    console.error("Rate limited by the Anthropic API; the next scheduled run will try again.");
  } else if (err instanceof Anthropic.APIError) {
    console.error(`Anthropic API error ${err.status}: ${err.message}`);
  } else {
    console.error(err);
  }
  process.exit(1);
});
