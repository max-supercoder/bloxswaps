import type { Prisma } from "@cms/generated/client";

/**
 * Public routes whose copy, metadata and FAQs are editable here. `:param` matches one segment, so
 * every individual value page is covered by a single entry.
 *
 * A pattern only belongs on this list once the route actually renders CMS copy. The editor resolves
 * pasted URLs against it, so a pattern nothing renders would accept an editor's work and then show
 * it nowhere — which is precisely what the list exists to prevent.
 *
 * `supportsFaqs` is false where the route already renders a richer FAQ system of its own. /faq
 * groups its questions into searchable categories with a featured set, which the flat `Faq` model
 * cannot express; offering the FAQ editor there would produce a duplicate list and a second
 * FAQPage schema, so that page takes copy and metadata only.
 */
export const CMS_PAGE_PATTERNS = [
  { pattern: "/trade-mm2", label: "Trade", supportsFaqs: true },
  { pattern: "/mm2-values", label: "MM2 Value List", supportsFaqs: true },
  // Covers rarity pages (/mm2-values/godly), type pages and individual item pages alike — they are
  // all one route, so one pattern reaches every one of them.
  { pattern: "/mm2-values/:slug", label: "Value page", supportsFaqs: true },
  { pattern: "/mm2-trade-checker", label: "Trade Checker", supportsFaqs: true },
  {
    pattern: "/mm2-trading-servers",
    label: "Trading Servers",
    supportsFaqs: true,
  },
  { pattern: "/faq", label: "FAQ", supportsFaqs: false },
] as const;

export type CmsPagePattern = (typeof CMS_PAGE_PATTERNS)[number];

/// The fixed pages, offered as shortcuts next to the URL box. Dynamic patterns are excluded.
export const CMS_PAGE_SHORTCUTS = CMS_PAGE_PATTERNS.filter(
  (page) => !page.pattern.includes(":"),
);

/// A page body starts as one empty paragraph rather than an empty document — Tiptap needs a node
/// to put the caret in, and an empty `content` array gives it nowhere to start typing.
export const EMPTY_DOC: Prisma.JsonValue = {
  type: "doc",
  content: [{ type: "paragraph" }],
};
