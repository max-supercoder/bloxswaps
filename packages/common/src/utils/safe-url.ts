// Editor-supplied URLs. The CMS body is stored as opaque Tiptap JSON — the API validates that it
// is an object, not what is inside it — so an href reaching the public renderer has been through
// no protocol check at all. `javascript:` in a link mark would run for every reader of the post.
// Both the editor (to reject on input) and the renderer (to cover migrated and pre-existing
// documents) run these, so neither side can be the only thing standing between the two.

const LINK_PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:"]);
const IMAGE_PROTOCOLS = new Set(["http:", "https:"]);

// Site-relative forms carry no protocol to abuse. A protocol-relative "//evil.com" is excluded
// deliberately — it reads as a path but resolves to another origin.
const isRelative = (url: string) =>
  (url.startsWith("/") && !url.startsWith("//")) || url.startsWith("#");

const hasAllowedProtocol = (url: string, allowed: Set<string>) => {
  try {
    return allowed.has(new URL(url).protocol);
  } catch {
    // Not parseable as absolute, and not relative — nothing safe left for it to be.
    return false;
  }
};

/** The href to render, or null when it is not one a reader should be able to activate. */
export const safeLinkUrl = (url: unknown): string | null => {
  // The value comes out of editor-authored JSON, so it is not guaranteed to be a string.
  if (typeof url !== "string") return null;

  const trimmed = url.trim();
  if (!trimmed) return null;

  return isRelative(trimmed) || hasAllowedProtocol(trimmed, LINK_PROTOCOLS)
    ? trimmed
    : null;
};

/** As `safeLinkUrl`, but for image sources — a `mailto:` or `tel:` image is meaningless. */
export const safeImageUrl = (url: unknown): string | null => {
  if (typeof url !== "string") return null;

  const trimmed = url.trim();
  if (!trimmed) return null;

  return isRelative(trimmed) || hasAllowedProtocol(trimmed, IMAGE_PROTOCOLS)
    ? trimmed
    : null;
};
