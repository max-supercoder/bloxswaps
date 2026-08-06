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

// An empty Tiptap document — what a brand new post starts from
export const EMPTY_DOC = {
  type: "doc",
  content: [{ type: "paragraph" }],
};
