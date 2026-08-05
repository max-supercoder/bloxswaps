import { cn } from "@heroui/react";
import GoogleIcon from "@web/src/components/ui/icons/GoogleIcon";
import { useTranslations } from "next-intl";

export default function GooglePreferredSourceButton({
  className,
}: {
  className?: string;
}) {
  const t = useTranslations("COMMON");

  return (
    <a
      className={cn(
        "group inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 p-1 pe-3.5 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:border-accent/40 hover:bg-accent/10 hover:shadow-[0_0_15px_rgba(234,56,77,0.3)]",
        className,
      )}
      href="https://google.com/preferences/source?q=bloxswaps.com"
      rel="noopener noreferrer"
      target="_blank"
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 transition-colors duration-300 group-hover:bg-white/15">
        <GoogleIcon className="w-3.5 h-3.5" />
      </span>
      <span className="max-w-64 text-xs font-medium leading-snug text-white/80 transition-colors duration-300 group-hover:text-white">
        {t("GOOGLE_PREFERRED_SOURCE")}
      </span>
    </a>
  );
}
