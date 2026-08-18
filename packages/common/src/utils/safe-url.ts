// Editor-supplied URLs. The CMS body is stored as opaque Tiptap JSON — the API validates that it
// is an object, not what is inside it — so an href reaching the public renderer has been through
// no protocol check at all. `javascript:` in a link mark would run for every reader of the post.
// Both the editor (to reject on input) and the renderer (to cover migrated and pre-existing
// documents) run these, so neither side can be the only thing standing between the two.

const LINK_PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:"]);
const IMAGE_PROTOCOLS = new Set(["http:", "https:"]);

// Site-relative forms carry no protocol to abuse, but the shape alone cannot tell them apart from
// the ones that escape the origin: a browser folds backslashes into slashes, so "/\evil.com" reads
// as a path and lands on another site, exactly as protocol-relative "//evil.com" does. Resolve
// against a base no real URL can claim and require the origin to survive.
const RELATIVE_URL_BASE = "https://relative.invalid";

const isRelative = (url: string) => {
  if (!url.startsWith("/") && !url.startsWith("#")) return false;

  try {
    return new URL(url, RELATIVE_URL_BASE).origin === RELATIVE_URL_BASE;
  } catch {
    return false;
  }
};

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
