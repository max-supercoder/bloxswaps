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

// What the site prints above a FAQ block when the editor has not overridden it. Shown as the
// placeholder so the field reads as an override rather than a required one.
export const DEFAULT_FAQ_HEADING = "Frequently Asked Questions";

// Cache purge on the web app. Short because a save must not sit waiting on it, and the ISR window
// is the fallback if it times out.
export const REVALIDATE_TIMEOUT_MS = 10_000;

/// How often the CMS looks for posts whose scheduled time has passed. A minute is finer than
/// anyone schedules to, and the check is one indexed query when nothing is due.
export const SCHEDULE_TICK_MS = 60_000;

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

// A URL path segment: lowercase, digits and single hyphens. Categories and tags are addressed by
// slug, so anything else would produce a route that cannot be reached.
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Dashboard: the window behind the "+N this week" line on the articles card.
export const POSTS_THIS_WEEK_DAYS = 7;

// Dashboard: how many entries the activity panel previews before "View all".
export const DASHBOARD_ACTIVITY_LIMIT = 6;

// The full activity screen. Set above any realistic backlog, so "View all" means all of it.
export const ACTIVITY_PAGE_LIMIT = 100;

/**
 * How many entries each content area is guaranteed. Without a floor, one bulk import stamps every
 * category and author with the same minute and buries every other area.
 */
export const ACTIVITY_MIN_PER_KIND = 1;

/**
 * How close two identical acts have to be before the feed treats them as one. The editor saves a
 * post's copy and its post-level fields through two calls, and an editor who presses save twice
 * did one thing, not two.
 */
export const ACTIVITY_COLLAPSE_MS = 60_000;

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
