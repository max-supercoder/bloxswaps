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
