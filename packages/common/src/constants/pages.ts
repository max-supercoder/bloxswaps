/**
 * Public routes whose copy, metadata and FAQs are editable in the CMS. `:param` matches one
 * segment, so every individual value page is covered by a single entry.
 *
 * A pattern only belongs here once the route actually renders `CmsPageContent` — the CMS resolves
 * pasted URLs against this list, and a pattern nothing renders would silently discard an editor's
 * work, which is exactly what this list exists to prevent.
 *
 * `supportsFaqs` is false where the route already renders its own richer FAQ system. /faq groups
 * its questions into searchable categories with a featured set, which the flat `Faq` model can't
 * express — offering the FAQ editor there would produce a duplicate list and a second FAQPage
 * schema, so that page takes copy and metadata from the CMS only.
 */
export const CMS_PAGE_PATTERNS = [
  { pattern: "/trade-mm2", label: "Trade", supportsFaqs: true },
  { pattern: "/mm2-values", label: "MM2 Value List", supportsFaqs: true },
  // Covers rarity pages (/mm2-values/godly), type pages and individual item pages alike — they
  // are all one route, so one pattern reaches every one of them.
  { pattern: "/mm2-values/:slug", label: "Value page", supportsFaqs: true },
  { pattern: "/mm2-trade-checker", label: "Trade Checker", supportsFaqs: true },
  {
    pattern: "/mm2-trading-servers",
    label: "Trading Servers",
    supportsFaqs: true,
  },
  { pattern: "/faq", label: "FAQ", supportsFaqs: false },
] as const;

/** The fixed pages, offered as shortcuts next to the URL box. Dynamic patterns are excluded. */
export const CMS_PAGE_SHORTCUTS = CMS_PAGE_PATTERNS.filter(
  (page) => !page.pattern.includes(":"),
);
