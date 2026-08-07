/**
 * Public routes whose copy, metadata and FAQs are editable in the CMS.
 *
 * A path only belongs here once the route actually renders `CmsPageContent` — the admin offers
 * these as the pages an editor can write, and an entry nothing renders would silently discard
 * their work, which is exactly what this list exists to prevent.
 */
/**
 * `supportsFaqs` is false where the route already renders its own richer FAQ system. /faq groups
 * its questions into searchable categories with a featured set, which the flat `Faq` model can't
 * express — offering the FAQ editor there would produce a duplicate list and a second FAQPage
 * schema, so that page takes copy and metadata from the CMS only.
 */
export const CMS_PAGES = [
  { path: "/mm2-values", label: "MM2 Value List", supportsFaqs: true },
  { path: "/mm2-trade-checker", label: "Trade Checker", supportsFaqs: true },
  {
    path: "/mm2-trading-servers",
    label: "Trading Servers",
    supportsFaqs: true,
  },
  { path: "/faq", label: "FAQ", supportsFaqs: false },
] as const;

export type CmsPagePath = (typeof CMS_PAGES)[number]["path"];

export const CMS_PAGE_PATHS = CMS_PAGES.map((page) => page.path);
