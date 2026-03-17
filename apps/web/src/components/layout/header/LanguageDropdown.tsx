import {
  Button,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
  Tooltip,
} from "@heroui/react";
import { CaretDown as CaretDownIcon } from "@phosphor-icons/react";
import flags, { DEFAULT_FLAG } from "@web/src/constants/flags";
import { permanentRedirect, usePathname } from "@web/src/i18n/navigation";
import type { Locale } from "@web/src/i18n/request";
import { useLocaleStore } from "@web/src/stores/locale";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

// Wrap in tooltip if English-only

export default function LanguageDropdown() {
  const pathname = usePathname();
  const currentLocale = useLocale() as Locale;
  const [selectedLocale, setSelectedLocale] = useState<Locale>(currentLocale);
  const t = useTranslations("COMMON");

  // Connect to our locale store
  const { setPreferredLocale, isEnglishOnlyRoute, switchToLocale } =
    useLocaleStore();

  // Check if current route is English-only
  const isEnglishOnly = isEnglishOnlyRoute(pathname);

  // Calculate the effective locale
  const effectiveLocale = isEnglishOnly ? ("en" as Locale) : selectedLocale;

  // Memoize the current flag to prevent unnecessary re-renders
  const currentFlag = useMemo(
    () => flags.find((flag) => flag.locale === effectiveLocale) ?? DEFAULT_FLAG,
    [effectiveLocale],
  );

  // Update local state when the URL locale changes
  useEffect(() => {
    setSelectedLocale(currentLocale);

    // Update the store if not on English-only route
    if (!isEnglishOnly) {
      setPreferredLocale(currentLocale);
    }
  }, [currentLocale, isEnglishOnly, setPreferredLocale]);

  const onAction = (key: React.Key) => {
    if (isEnglishOnly) return;

    const locale = key as Locale;

    // Immediately update the local state
    setSelectedLocale(locale);

    // Use the unified switchToLocale method
    const href = switchToLocale(locale, pathname);

    // For English, we need to force a page reload
    // if (locale === 'en') {
    //   console.log('Switching to English, targetPath:', targetPath);
    //   console.log('Cookies before navigation:', document.cookie);

    //   // Force a full page reload to ensure the locale change takes effect
    //   window.location.href = targetPath;
    // } else {
    //   // For non-English locales, use the standard approach
    //   router.push(pathname, { locale });
    // }
    // we do this because we want to fully reload cuz of the server components (e.g. footer) not being updated
    permanentRedirect({
      href,
      locale,
    });
  };

  const renderLanguageButton = function languageButton() {
    return (
      <Button
        aria-label="Select language"
        className={`w-fit h-9 min-h-9 flex gap-1.5 px-3 ${
          isEnglishOnly
            ? "opacity-50 cursor-not-allowed"
            : "cursor-pointer hover:bg-white/8"
        } bg-white/4 border border-white/6 rounded-lg items-center justify-center transition-colors`}
        disabled={isEnglishOnly}
      >
        <Image
          alt={currentFlag.locale}
          className="h-4 w-4 rounded-sm"
          src={currentFlag.flag}
        />
        <span className="text-white/80 text-xs font-semibold tracking-wide">
          {currentFlag.abbr ?? currentFlag.name.substring(0, 3).toUpperCase()}
        </span>
        <CaretDownIcon className="h-2.5 w-2.5 text-white/30" />
      </Button>
    );
  };

  return (
    <>
      {isEnglishOnly ? (
        <Tooltip
          content={
            t("ENGLISH_ONLY_TOOLTIP") ||
            "This page is only available in English"
          }
        >
          {renderLanguageButton()}
        </Tooltip>
      ) : (
        <Dropdown
          shouldBlockScroll={false}
          classNames={{
            content:
              "bg-[#0c0f18] border border-white/6 rounded-lg p-1 min-w-[160px]",
          }}
        >
          <DropdownTrigger>{renderLanguageButton()}</DropdownTrigger>
          <DropdownMenu
            aria-label="Language selection"
            className="overflow-auto max-h-96"
            items={flags}
            selectedKeys={[effectiveLocale]}
            selectionMode="single"
            variant="flat"
            onAction={onAction}
          >
            {(item) => (
              <DropdownItem
                key={item.locale}
                startContent={
                  <Image
                    alt={item.locale}
                    className="w-4 h-4 rounded-sm"
                    src={item.flag}
                  />
                }
                textValue={item.name}
              >
                <span className="text-white/70 text-xs font-medium">
                  {item.name}
                </span>
              </DropdownItem>
            )}
          </DropdownMenu>
        </Dropdown>
      )}
    </>
  );
}
