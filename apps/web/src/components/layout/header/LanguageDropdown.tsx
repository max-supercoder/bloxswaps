import {
  Button,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
  Tooltip,
} from "@heroui/react";
import flags, { DEFAULT_FLAG } from "@web/src/constants/flags";
import { permanentRedirect, usePathname } from "@web/src/i18n/navigation";
import type { Locale } from "@web/src/i18n/request";
import { useLocaleStore } from "@web/src/stores/locale";
import { CaretDown as CaretDownIcon } from "@phosphor-icons/react";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";

// Wrap in tooltip if English-only

export default function LanguageDropdown() {
  const pathname = usePathname();
  const currentLocale = useLocale() as Locale;
  const [selectedLocale, setSelectedLocale] = useState<Locale>(currentLocale);
  const t = useTranslations("COMMON");

  // Connect to our locale store
  const { setPreferredLocale, isEnglishOnlyRoute, switchToLocale } = useLocaleStore();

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
        className={`w-fit flex p-[11px] ${
          isEnglishOnly ? "bg-grad-1/50 opacity-70" : "bg-grad-1"
        } shadow-custom-light rounded-md ${
          isEnglishOnly ? "cursor-not-allowed" : "cursor-pointer"
        } items-center justify-center`}
        disabled={isEnglishOnly}
      >
        <Image
          alt={currentFlag.locale}
          className="h-full w-full max-h-[18px] max-w-[18px]"
          src={currentFlag.flag}
        />
        <span className="text-white text-sm font-semibold ">
          {currentFlag.name.substring(0, 3).toUpperCase()}
        </span>
        <CaretDownIcon className="h-3 w-3" />
      </Button>
    );
  };

  return (
    <>
      {isEnglishOnly ? (
        <Tooltip content={t("ENGLISH_ONLY_TOOLTIP") || "This page is only available in English"}>
          {renderLanguageButton()}
        </Tooltip>
      ) : (
        <Dropdown shouldBlockScroll={false}>
          <DropdownTrigger>{renderLanguageButton()}</DropdownTrigger>
          <DropdownMenu
            aria-label="Language selection"
            className="overflow-auto max-h-96 text-white rounded-lg"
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
                    className="max-w-4 max-h-4 md:max-w-5 md:max-h-5"
                    src={item.flag}
                  />
                }
                textValue={item.name}
              >
                <span className="text-white text-xs md:text-sm font-semibold leading-tight">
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
