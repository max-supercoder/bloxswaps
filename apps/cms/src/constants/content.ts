import type { ContentSettingKey } from "@cms/lib/content/settings";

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

/// How often the CMS looks for posts whose scheduled time has passed. A minute is finer than
/// anyone schedules to, and the check is one indexed query when nothing is due.
export const SCHEDULE_TICK_MS = 60_000;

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

/**
 * What each content setting is called, wherever it is named — the screen that toggles it and the
 * activity feed that records the toggle. One source so a row cannot name a setting differently
 * from the switch that changed it.
 */
export const CONTENT_SETTING_NAMES: Record<ContentSettingKey, string> = {
  "content.requireMetaDescription": "Require a meta description",
  "content.faqSchema": "FAQ schema markup",
  "content.autoPublishScheduled": "Auto-publish scheduled posts",
};
