import { defineArrayMember, defineField, defineType } from "sanity";

/**
 * One article. Mirrors the `Article` type in lib/seed-articles.ts, and keeps
 * its teaser/body split: `teaser` is free, `body` is behind the paywall.
 * (The dataset must be private for that to hold; see lib/cms.ts.)
 */
export const article = defineType({
  name: "article",
  title: "Article",
  type: "document",
  fields: [
    defineField({ name: "title", type: "string", validation: (r) => r.required().max(160) }),
    defineField({
      name: "slug",
      type: "slug",
      options: { source: "title", maxLength: 96 },
      validation: (r) => r.required(),
    }),
    defineField({ name: "dek", title: "Dek (standfirst)", type: "string" }),
    defineField({
      name: "section",
      type: "string",
      options: { list: ["Politics", "Business", "Technology", "Science", "Culture"] },
      validation: (r) => r.required(),
    }),
    defineField({ name: "byline", type: "string", validation: (r) => r.required() }),
    defineField({
      name: "publishedAt",
      type: "datetime",
      initialValue: () => new Date().toISOString(),
      validation: (r) => r.required(),
    }),
    defineField({ name: "readingMinutes", type: "number", validation: (r) => r.min(1).integer() }),
    defineField({
      name: "teaser",
      title: "Teaser paragraphs (free)",
      type: "array",
      of: [defineArrayMember({ type: "text", rows: 3 })],
      validation: (r) => r.required().min(1),
    }),
    defineField({
      name: "body",
      title: "Body paragraphs (paywalled)",
      type: "array",
      of: [defineArrayMember({ type: "text", rows: 3 })],
    }),
    defineField({
      name: "origin",
      title: "Origin",
      description: "Set by the newsroom service on generated articles.",
      type: "object",
      readOnly: true,
      fields: [
        defineField({ name: "source", type: "string" }),
        defineField({ name: "model", type: "string" }),
      ],
    }),
  ],
  orderings: [
    { title: "Newest", name: "publishedDesc", by: [{ field: "publishedAt", direction: "desc" }] },
  ],
  preview: {
    select: { title: "title", section: "section", source: "origin.source" },
    prepare: ({ title, section, source }) => ({
      title,
      subtitle: [section, source === "newsroom" ? "generated" : "hand-written"].filter(Boolean).join(" · "),
    }),
  },
});
