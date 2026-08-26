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
