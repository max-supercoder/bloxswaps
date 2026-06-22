import { Dropdown, Tooltip } from "@heroui/react";
import { CaretDown as CaretDownIcon } from "@phosphor-icons/react";
import flags, { DEFAULT_FLAG } from "@web/src/constants/flags";
import { usePathname } from "@web/src/i18n/navigation";
import { routing } from "@web/src/i18n/routing";
import type { Locale } from "@web/src/i18n/utils";
import { useBlogAlternatesStore } from "@web/src/stores/blogAlternates";
import { useLocaleStore } from "@web/src/stores/locale";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

export default function LanguageDropdown() {
  const pathname = usePathname();
  const currentLocale = useLocale() as Locale;
  const [selectedLocale, setSelectedLocale] = useState<Locale>(currentLocale);
  const t = useTranslations("COMMON");
  const { setPreferredLocale, isEnglishOnlyRoute, switchToLocale } =
    useLocaleStore();
  const isEnglishOnly = isEnglishOnlyRoute(pathname);
  const effectiveLocale = isEnglishOnly ? ("en" as Locale) : selectedLocale;
  const currentFlag =
    flags.find((flag) => flag.locale === effectiveLocale) ?? DEFAULT_FLAG;

  useEffect(() => {
    setSelectedLocale(currentLocale);

    if (!isEnglishOnly) {
      setPreferredLocale(currentLocale);
    }
  }, [currentLocale, isEnglishOnly, setPreferredLocale]);

  const onAction = (key: React.Key) => {
    if (isEnglishOnly) return;

    const locale = key as Locale;
    setSelectedLocale(locale);

    switchToLocale(locale, pathname);

    const blogAlternates = useBlogAlternatesStore.getState().alternates;
    const isBlogPost = Object.keys(blogAlternates).length > 0;
    if (isBlogPost) {
      const altSlug = blogAlternates[locale];
      const path = altSlug ? `/blog/${altSlug}` : "/blog";
      window.location.href = locale === "en" ? path : `/${locale}${path}`;
      return;
    }

    const withoutLocale = window.location.pathname.replace(
      new RegExp(`^/(${routing.locales.join("|")})(/|$)`),
      "/",
    );
    const target =
      locale === "en" ? withoutLocale : `/${locale}${withoutLocale}`;
    if (window.location.pathname === target) window.location.reload();
    else window.location.href = target;
  };

  const languageButtonContent = (
    <>
      <Image
        alt={currentFlag.name}
        className="h-4 w-4 rounded-sm"
        src={currentFlag.flag}
      />
      <span className="text-white/80 text-xs font-semibold tracking-wide">
        {currentFlag.abbr}
      </span>
      <CaretDownIcon className="h-2.5 w-2.5 text-white/30" />
    </>
  );

  const languageButtonClass = `w-fit h-9 min-h-9 flex gap-1.5 px-3 ${
    isEnglishOnly
      ? "opacity-50 cursor-not-allowed"
      : "cursor-pointer hover:bg-white/8"
  } bg-white/4 border border-white/6 rounded-lg items-center justify-center transition-colors`;

  return (
    <>
      {isEnglishOnly ? (
        <Tooltip>
          <Tooltip.Trigger
            aria-label="Select language"
            className={languageButtonClass}
          >
            {languageButtonContent}
          </Tooltip.Trigger>
          <Tooltip.Content>
            {t("ENGLISH_ONLY_TOOLTIP") ||
              "This page is only available in English"}
          </Tooltip.Content>
        </Tooltip>
      ) : (
        <Dropdown>
          <Dropdown.Trigger
            aria-label="Select language"
            className={languageButtonClass}
          >
            {languageButtonContent}
          </Dropdown.Trigger>
          <Dropdown.Popover
            className="min-w-[160px] rounded-lg border border-white/6 bg-overlay p-1"
            placement="bottom start"
          >
            <Dropdown.Menu
              aria-label="Language selection"
              className="max-h-96 overflow-auto"
              items={flags}
              selectedKeys={[effectiveLocale]}
              selectionMode="single"
              onAction={onAction}
            >
              {(item) => (
                <Dropdown.Item
                  key={item.locale}
                  className="rounded-md px-3 py-2 text-xs font-medium text-white/70 transition-colors hover:bg-white/5 hover:text-white"
                  id={item.locale}
                  textValue={item.name}
                >
                  <div className="flex items-center gap-2">
                    <Image
                      alt={item.name}
                      className="h-4 w-4 rounded-sm"
                      src={item.flag}
                    />
                    <span>{item.name}</span>
                  </div>
                </Dropdown.Item>
              )}
            </Dropdown.Menu>
          </Dropdown.Popover>
        </Dropdown>
      )}
    </>
  );
}
