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

// What the site prints above a FAQ block when the editor has not overridden it. Shown as the
// placeholder so the field reads as an override rather than a required one.
export const DEFAULT_FAQ_HEADING = "Frequently Asked Questions";

// Cache purge on the web app. Short because a save must not sit waiting on it, and the ISR window
// is the fallback if it times out.
export const REVALIDATE_TIMEOUT_MS = 10_000;

/**
 * What a post is called before anyone has written it. Creating a draft asks for nothing, so these
 * stand in until the editor types over them — and `updateStatus` refuses to publish a post still
 * carrying the placeholder slug, because a slug is the one field a published post cannot change
 * for free.
 */
export const DRAFT_TITLE = "Untitled";
export const DRAFT_SLUG_PREFIX = "untitled-";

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
