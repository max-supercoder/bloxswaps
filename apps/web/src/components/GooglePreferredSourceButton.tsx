import { cn } from "@heroui/react";
import preferredSourceBadges, {
  DEFAULT_PREFERRED_SOURCE_BADGE,
  GOOGLE_PREFERRED_SOURCE_URL,
} from "@web/src/constants/google-preferred-source";
import Image from "next/image";
import { useLocale } from "next-intl";

export default function GooglePreferredSourceButton({
  className,
}: {
  className?: string;
}) {
  const locale = useLocale();
  const badge = preferredSourceBadges[locale] ?? DEFAULT_PREFERRED_SOURCE_BADGE;

  return (
    <a
      className={cn(
        "inline-block transition-transform duration-300 hover:-translate-y-1",
        className,
      )}
      href={GOOGLE_PREFERRED_SOURCE_URL}
      rel="noopener noreferrer"
      target="_blank"
    >
      <Image
        alt={badge.label}
        className="h-11 w-auto"
        loading="lazy"
        src={badge.image}
      />
    </a>
  );
}
