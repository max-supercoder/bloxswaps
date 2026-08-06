import GoogleIcon from "@web/src/components/ui/icons/GoogleIcon";
import { useTranslations } from "next-intl";

export default function GooglePreferredSource() {
  const t = useTranslations("COMMON");

  return (
    <a
      className="group mb-2 flex items-center gap-2.5 rounded-lg border border-blueGrey/20 bg-blueGrey/10 p-1 pe-3 transition-all duration-300 hover:border-accent/40 hover:bg-blueGrey/20 sm:ms-auto"
      href="https://google.com/preferences/source?q=bloxswaps.com"
      rel="noopener noreferrer"
      target="_blank"
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white/5 ring-1 ring-white/10 transition-colors duration-300 group-hover:bg-white/10">
        <GoogleIcon />
      </span>
      <span className="font-medium text-white/85 transition-colors duration-300 group-hover:text-white">
        {t("GOOGLE_PREFERRED_SOURCE")}
      </span>
    </a>
  );
}
