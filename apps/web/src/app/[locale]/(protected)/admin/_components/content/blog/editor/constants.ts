import type { Prisma } from "@bloxswaps/database";

// Text colours the editor offers. Values are CSS variables so a future light
// theme reskins existing content — DESIGN.md forbids hardcoded hex.
export const EDITOR_TEXT_COLORS = [
  { label: "Body", value: null, className: "bg-white/70" },
  { label: "White", value: "var(--color-white)", className: "bg-white" },
  { label: "Muted", value: "var(--color-gray-400)", className: "bg-white/40" },
  { label: "Accent", value: "var(--accent)", className: "bg-accent" },
  { label: "Success", value: "var(--success)", className: "bg-success" },
  { label: "Warning", value: "var(--warning)", className: "bg-warning" },
] as const;

export const LINK_REL_OPTIONS = [
  "dofollow",
  "nofollow",
  "sponsored",
  "ugc",
] as const;

export type LinkRel = (typeof LINK_REL_OPTIONS)[number];

// Tiptap documents are stored in Json columns, so the editor carries Prisma's write type for one
// end to end — every DTO taking a document takes `InputJsonValue`, and matching it here is what
// lets a document be passed to a mutation without a cast.
export type TiptapDocument = Prisma.InputJsonObject;

// An empty Tiptap document — what a brand new post starts from
export const EMPTY_DOC: TiptapDocument = {
  type: "doc",
  content: [{ type: "paragraph" }],
};

const canonical = (doc: TiptapDocument) =>
  JSON.stringify(doc, (_key, value) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(
          Object.entries(value).sort(([a], [b]) => a.localeCompare(b)),
        )
      : value,
  );

/**
 * Compares two documents ignoring key order. Documents are stored in `jsonb` columns, which sort
 * object keys on write, so a saved document never string-matches the editor's own output — a plain
 * `JSON.stringify` comparison reports everything that has been edited as still unsaved.
 */
export const sameDocument = (a: TiptapDocument, b: TiptapDocument) =>
  canonical(a) === canonical(b);
