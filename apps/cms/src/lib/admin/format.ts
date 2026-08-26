import { HREFLANG_BY_LOCALE } from "@bloxswaps/common";
import type { PostTranslation } from "@cms/generated/client";

const LANGUAGE_NAMES = new Intl.DisplayNames(["en"], { type: "language" });

/**
 * "el" reads as a code in a sentence and "Greek" reads as a sentence. `ph` and `my` are
 * country-style codes in this system, so they go through the hreflang map to reach a language.
 */
export const localeName = (locale: PostTranslation["locale"]) =>
  LANGUAGE_NAMES.of(HREFLANG_BY_LOCALE[locale] ?? locale) ??
  locale.toUpperCase();

/**
 * One date format for the whole admin. The list and the editor show the same post's timestamp on
 * adjacent screens, so two formatters would read as two different dates.
 */
const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

export const formatDate = (value: Date) => DATE_FORMAT.format(value);

/**
 * The activity feed lists several edits from the same day, which a date alone renders as identical
 * rows. Same base format as above so the two never read as different calendars.
 */
const DATE_TIME_FORMAT = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export const formatDateTime = (value: Date) => DATE_TIME_FORMAT.format(value);

const RELATIVE_FORMAT = new Intl.RelativeTimeFormat("en-GB", {
  numeric: "auto",
});

const MINUTE_S = 60;
const HOUR_S = 60 * MINUTE_S;
const DAY_S = 24 * HOUR_S;
const WEEK_S = 7 * DAY_S;

/**
 * How long ago something happened. Past a week the distance stops being useful and the date is
 * what an editor actually wants, so it falls back to the format above.
 */
export function formatRelative(value: Date) {
  const seconds = Math.round((value.getTime() - Date.now()) / 1000);
  const ago = Math.abs(seconds);

  if (ago < MINUTE_S) return "Just now";
  if (ago < HOUR_S)
    return RELATIVE_FORMAT.format(Math.round(seconds / MINUTE_S), "minute");
  if (ago < DAY_S)
    return RELATIVE_FORMAT.format(Math.round(seconds / HOUR_S), "hour");
  if (ago < WEEK_S)
    return RELATIVE_FORMAT.format(Math.round(seconds / DAY_S), "day");

  return formatDate(value);
}
