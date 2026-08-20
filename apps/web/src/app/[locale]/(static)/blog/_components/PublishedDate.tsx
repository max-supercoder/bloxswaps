import { toHreflang } from "@bloxswaps/common";
import type { Locale } from "@web/src/i18n/utils";

interface PublishedDateProps {
  date?: string | null;
  locale: Locale;
  month?: Intl.DateTimeFormatOptions["month"];
  className?: string;
}

export function formatPostDate(
  date: string,
  locale: Locale,
  month: Intl.DateTimeFormatOptions["month"] = "short",
) {
  return new Date(date).toLocaleDateString(toHreflang(locale), {
    year: "numeric",
    month,
    day: "numeric",
  });
}

export function PublishedDate({
  date,
  locale,
  month = "short",
  className,
}: PublishedDateProps) {
  if (!date) return null;

  return (
    <time className={className} dateTime={date}>
      {formatPostDate(date, locale, month)}
    </time>
  );
}
