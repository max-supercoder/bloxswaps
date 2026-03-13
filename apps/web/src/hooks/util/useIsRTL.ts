import { useLocale } from "next-intl";

export function useIsRTL(): boolean {
  const locale = useLocale();
  return locale === "ar";
}
