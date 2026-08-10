import { defaultLocale, type Locale } from "@bloxswaps/common";
import { ContentStatus } from "@bloxswaps/database";

// DeepL target codes per locale, ported from the retired Contentful sidebar app.
// `ph`/`my` are country-style codes here but map to DeepL's Tagalog and Malay.
export const DEEPL_TARGET_LANG: Partial<Record<Exclude<Locale, "en">, string>> =
  {
    de: "DE",
    es: "ES",
    fr: "FR",
    pl: "PL",
    pt: "PT-PT",
    ru: "RU",
    ar: "AR",
    ro: "RO",
    it: "IT",
    id: "ID",
    nl: "NL",
    ph: "TL",
    my: "MS",
    hi: "HI",
    tr: "TR",
    ko: "KO",
    ja: "JA",
    sv: "SV",
    el: "EL",
    cs: "CS",
  };

export const isTranslatableLocale = (locale: string) =>
  locale !== defaultLocale && locale in DEEPL_TARGET_LANG;

// Which status a post may move to from its current one. PUBLISHED only goes
// back to DRAFT — unpublishing is deliberate, and re-review isn't a thing once
// something has been live.
export const ALLOWED_STATUS_TRANSITIONS: Record<
  ContentStatus,
  ContentStatus[]
> = {
  [ContentStatus.DRAFT]: [
    ContentStatus.IN_REVIEW,
    ContentStatus.SCHEDULED,
    ContentStatus.PUBLISHED,
  ],
  [ContentStatus.IN_REVIEW]: [
    ContentStatus.DRAFT,
    ContentStatus.SCHEDULED,
    ContentStatus.PUBLISHED,
  ],
  [ContentStatus.SCHEDULED]: [ContentStatus.DRAFT, ContentStatus.PUBLISHED],
  [ContentStatus.PUBLISHED]: [ContentStatus.DRAFT],
};

// How often the cron sweeps for SCHEDULED posts whose time has come
export const SCHEDULED_PUBLISH_CRON = "*/5 * * * *";

// Featured carousel on the blog index
export const FEATURED_POSTS_LIMIT = 5;

// Cache purge on the web app. Short because a publish must not sit waiting on it, and the ISR
// window is the fallback if it times out.
export const REVALIDATE_TIMEOUT_MS = 10_000;

// Translation fan-out. Few attempts with a long backoff: a DeepL failure is usually rate limiting
// or an outage, neither of which is helped by retrying hard.
export const TRANSLATE_JOB_ATTEMPTS = 3;
export const TRANSLATE_JOB_BACKOFF_MS = 60_000;

// Dashboard: how many recent edits the activity feed lists
export const ACTIVITY_FEED_LIMIT = 8;

// Dashboard: the window behind the "+N this week" line on the total-articles tile
export const POSTS_THIS_WEEK_DAYS = 7;
