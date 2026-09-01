/// Tiptap needs a node to put the caret in, so an empty document is one empty paragraph rather
/// than an empty `content` array — which would give it nowhere to start typing.
///
/// Deliberately neither `as const` nor annotated: it seeds a new row, where Prisma wants an
/// `InputJsonValue` that cannot be null, and it stands in for a stored body or answer, which is a
/// `JsonValue` that can. The inferred literal type is the only one assignable to both.
export const EMPTY_DOC = {
  type: "doc",
  content: [{ type: "paragraph" }],
};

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
 * Where the body toolbar and the settings rail pin themselves: directly under the editor's own
 * sticky header. Both stuck to `top: 0` before, so the toolbar spent every scroll behind it.
 *
 * The real offset is measured from the header and published as `--editor-header-height`, because
 * the header wraps: one row at 78px on a wide window, 126px at 1024 and 170px at 760, at which
 * point a fixed 78 left the toolbar entirely underneath it. This is only the value used until the
 * first measurement lands, and the SSR fallback.
 */
export const EDITOR_HEADER_HEIGHT_VAR = "--editor-header-height";
export const EDITOR_TOOLBAR_TOP = 78;

/// `top` for anything pinned under the editor header, measured where possible.
export const EDITOR_STICKY_TOP = `var(${EDITOR_HEADER_HEIGHT_VAR}, ${EDITOR_TOOLBAR_TOP}px)`;

/**
 * The image popover's width in pixels, and the margin it keeps from the toolbar's edges.
 *
 * Its left offset is worked out from the button it belongs to, so the width has to be known before
 * the panel renders — hence a number here as well as the `w-72` class it must agree with.
 */
export const IMAGE_PANEL_WIDTH = 288;
export const IMAGE_PANEL_MARGIN = 8;

/**
 * The admin shell's `main` bottom padding, in pixels (`py-7`).
 *
 * The editor's sticky rail cannot extend past its parent, and its parent stops short of the page
 * by exactly this much — so without subtracting it the final stretch of scroll pushes the rail up
 * by 28px and slides its tabs under the header. Keep in step with `AdminShell`.
 */
export const ADMIN_MAIN_PADDING_BOTTOM = 28;

/**
 * The gap between the editor's header and the grid below it (`gap-4`).
 *
 * Counted against the rail's height for the same reason as the padding: the rail is the tallest
 * thing on a page whose article is short, so any pixel it has beyond the space available becomes
 * a pixel of page scroll — and a sticky element cannot hold still against scrolling its own
 * container causes. Sized to fit, the page does not scroll and the rail simply stays.
 */
export const EDITOR_CONTENT_GAP = 16;
