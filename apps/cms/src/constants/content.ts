// Featured carousel on the blog index
export const FEATURED_POSTS_LIMIT = 5;

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

// Where Google truncates a result. Shared by every screen that writes meta, so the two cannot
// disagree about the same SEO rule.
export const META_TITLE_MAX_LENGTH = 60;
export const META_DESCRIPTION_MAX_LENGTH = 160;

// Admin list page size — the editor scans this list, so it is longer than the public one.
export const ADMIN_PAGE_SIZE = 25;

// Cache purge on the web app. Short because a save must not sit waiting on it, and the ISR window
// is the fallback if it times out.
export const REVALIDATE_TIMEOUT_MS = 10_000;

/**
 * Which status a post may move to from its current one. PUBLISHED only goes back to DRAFT —
 * unpublishing is deliberate, and re-review isn't a thing once something has been live.
 */
export const ALLOWED_STATUS_TRANSITIONS = {
  DRAFT: ["IN_REVIEW", "SCHEDULED", "PUBLISHED"],
  IN_REVIEW: ["DRAFT", "SCHEDULED", "PUBLISHED"],
  SCHEDULED: ["DRAFT", "PUBLISHED"],
  PUBLISHED: ["DRAFT"],
} as const;

// A URL path segment: lowercase, digits and single hyphens. Categories and tags are addressed by
// slug, so anything else would produce a route that cannot be reached.
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
