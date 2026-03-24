"use client";

import {
  Button,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
  Tooltip,
} from "@heroui/react";
import { GlobeIcon } from "@phosphor-icons/react";
import flags from "@web/src/constants/flags";
import { usePathname } from "@web/src/i18n/navigation";
import type { Locale } from "@web/src/i18n/utils";
import { useBlogAlternatesStore } from "@web/src/stores/blogAlternates";
import { useLocaleStore } from "@web/src/stores/locale";
import { AnimatePresence, motion } from "framer-motion";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";

export default function MobileLanguageDropdown() {
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const [selectedLocale, setSelectedLocale] = useState<Locale>(locale);

  // Connect to our locale store
  const { setPreferredLocale, isEnglishOnlyRoute } = useLocaleStore();

  // Determine the effective locale based on the path
  const effectiveLocale = isEnglishOnlyRoute(pathname)
    ? ("en" as Locale)
    : selectedLocale;

  // Get the current language display information
  const currentLanguage = useMemo(() => {
    const found = flags.find((l) => l.locale === effectiveLocale);
    return found || flags.find((l) => l.locale === "en");
  }, [effectiveLocale]);

  // Update local state when the URL locale changes
  useEffect(() => {
    setSelectedLocale(locale);

    // Update the store if not on English-only route
    if (!isEnglishOnlyRoute(pathname)) {
      setPreferredLocale(locale);
    }
  }, [locale, pathname, setPreferredLocale, isEnglishOnlyRoute]);

  const changeLanguage = useCallback(
    (newLocale: Locale) => {
      // Immediately update the local state
      setSelectedLocale(newLocale);

      // Update cookies/preferences
      useLocaleStore.getState().switchToLocale(newLocale, pathname);

      // For English, we need to force a page reload
      // if (newLocale === 'en') {
      //   // Force a full page reload to ensure the locale change takes effect
      //   window.location.href = targetPath;
      // } else {
      //   // For non-English locales, use the standard approach
      //   router.push(pathname, { locale: newLocale as Locale });
      // }
      // If on a blog post, use alternates to navigate to the correct slug
      const blogAlternates = useBlogAlternatesStore.getState().alternates;
      const isBlogPost = Object.keys(blogAlternates).length > 0;
      if (isBlogPost) {
        const altSlug = blogAlternates[newLocale];
        const path = altSlug ? `/blog/${altSlug}` : "/blog";
        window.location.href =
          newLocale === "en" ? path : `/${newLocale}${path}`;
        return;
      }

      const withoutLocale = window.location.pathname.replace(
        /^\/(en|es|fr|de|pt|ru|pl|ar)(\/|$)/,
        "/",
      );
      const target =
        newLocale === "en" ? withoutLocale : `/${newLocale}${withoutLocale}`;
      if (window.location.pathname === target) window.location.reload();
      else window.location.href = target;
    },
    [pathname],
  );

  // Add translation hook
  const t = useTranslations("COMMON");

  // Check if current route is English-only
  const isEnglishOnly = isEnglishOnlyRoute(pathname);

  return (
    <div className="w-full">
      <div className="mb-4">
        <h2 className="text-white font-semibold text-lg">{t("LANGUAGE")}</h2>
      </div>

      <div className="bg-gradient-to-r from-[#1A1D26]/70 to-[#1A1D26]/20 rounded-xl backdrop-blur-sm border border-accent/10 p-3">
        {isEnglishOnly ? (
          <Tooltip
            content={
              t("ENGLISH_ONLY_TOOLTIP") ||
              "This page is only available in English"
            }
          >
            <Button
              disabled
              className="flex items-center justify-between w-full bg-[#1A1D26]/80 text-white/70 p-3 rounded-lg border border-white/5 opacity-70 cursor-not-allowed"
              variant="flat"
            >
              <div className="flex items-center gap-2">
                {currentLanguage?.flag ? (
                  <Image
                    alt={currentLanguage.name}
                    className="w-full h-full object-cover max-w-6 max-h-6"
                    src={currentLanguage.flag}
                  />
                ) : (
                  <GlobeIcon className="h-5 w-5" />
                )}
                <span className="text-sm font-medium">
                  {currentLanguage?.name || "English"}
                </span>
              </div>
              <span className="text-xs text-white/60">English Only</span>
            </Button>
          </Tooltip>
        ) : (
          <Dropdown placement="bottom-start">
            <DropdownTrigger>
              <Button
                className="flex items-center justify-between w-full bg-[#1A1D26]/80 hover:bg-[#1A1D26] text-white/90 hover:text-white p-3 rounded-lg border border-white/5 hover:border-accent/20 transition-all duration-300"
                variant="flat"
              >
                <div className="flex items-center gap-2">
                  {currentLanguage?.flag ? (
                    <Image
                      alt={currentLanguage.name}
                      className="w-full h-full object-cover max-w-6 max-h-6"
                      src={currentLanguage.flag}
                    />
                  ) : (
                    <GlobeIcon className="h-5 w-5" />
                  )}
                  <span className="text-sm font-medium">
                    {currentLanguage?.name || "English"}
                  </span>
                </div>
                <span className="text-xs text-white/60">{t("CHANGE")}</span>
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              aria-label="Language options"
              className="bg-black/90 backdrop-blur-md border border-accent/20 shadow-lg shadow-accent/5 rounded-xl min-w-44 z-50"
            >
              {flags.map((item) => (
                <DropdownItem
                  key={item.locale}
                  className={`
                    flex items-center gap-2 px-3 py-2 text-white/80 hover:text-white hover:bg-accent/10 rounded-lg transition-all duration-300
                    ${effectiveLocale === item.locale ? "bg-accent/10 text-accent" : ""}
                  `}
                  textValue={item.name}
                  onPress={() => changeLanguage(item.locale)}
                >
                  <AnimatePresence initial={false} mode="wait">
                    <motion.div
                      key={item.locale}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-center gap-2 w-full"
                      exit={{ opacity: 0, y: 5 }}
                      initial={{ opacity: 0, y: -5 }}
                      transition={{ duration: 0.2 }}
                    >
                      <div className="relative w-6 h-6 overflow-hidden rounded-full border border-gray-700/30">
                        <Image
                          alt={item.name}
                          className="w-full h-full object-cover"
                          src={item.flag}
                        />
                      </div>
                      <span className="text-sm font-medium">{item.name}</span>
                    </motion.div>
                  </AnimatePresence>
                </DropdownItem>
              ))}
            </DropdownMenu>
          </Dropdown>
        )}
      </div>
    </div>
  );
}
