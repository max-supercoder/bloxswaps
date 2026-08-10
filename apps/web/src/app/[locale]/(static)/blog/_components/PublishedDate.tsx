import { toHreflang } from "@bloxswaps/common";
import type { Locale } from "@web/src/i18n/utils";

interface PublishedDateProps {
  date?: string | null;
  locale: Locale;
  month?: Intl.DateTimeFormatOptions["month"];
  className?: string;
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
      {new Date(date).toLocaleDateString(toHreflang(locale), {
        year: "numeric",
        month,
        day: "numeric",
      })}
    </time>
  );
}
