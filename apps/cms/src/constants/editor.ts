/**
 * How an image sits in an article. The values land in the document JSON as `attrs.size` and
 * `attrs.align`, which is what the public renderer reads — nothing here is written into HTML,
 * because the site never parses the editor's markup.
 *
 * Widths are literal Tailwind classes rather than a computed string: `w-[42%]` only exists in the
 * built CSS because that exact text appears in a source file. Promote these to
 * `@bloxswaps/common` when the public renderer is wired, so the two cannot disagree about what
 * "medium" means.
 */
export const IMAGE_SIZES = [
  { id: "s", label: "S", width: "w-[42%]" },
  { id: "m", label: "M", width: "w-[68%]" },
  { id: "full", label: "Full", width: "w-full" },
] as const;

export const IMAGE_ALIGNMENTS = [
  { id: "left", label: "Align left", justify: "justify-start" },
  { id: "center", label: "Align centre", justify: "justify-center" },
  { id: "right", label: "Align right", justify: "justify-end" },
] as const;

export type ImageSize = (typeof IMAGE_SIZES)[number]["id"];
export type ImageAlignment = (typeof IMAGE_ALIGNMENTS)[number]["id"];

export const DEFAULT_IMAGE_SIZE: ImageSize = "full";
export const DEFAULT_IMAGE_ALIGNMENT: ImageAlignment = "center";

/**
 * Where the body toolbar pins itself: directly under the editor page's own sticky header, which
 * measures 78px. Both stuck to `top: 0` before, so the toolbar spent every scroll hidden behind
 * the header. A narrow viewport wraps the header taller than this and they overlap again — the
 * admin is a desktop tool, and the alternative is a fixed-height header that clips its own
 * buttons.
 */
export const EDITOR_TOOLBAR_TOP = 78;
