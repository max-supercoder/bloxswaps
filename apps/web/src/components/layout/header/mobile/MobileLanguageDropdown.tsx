"use client";

import { Button, Dropdown } from "@heroui/react";
import { GlobeIcon } from "@phosphor-icons/react";
import flags from "@web/src/constants/flags";
import { usePathname } from "@web/src/i18n/navigation";
import type { Locale } from "@web/src/i18n/utils";
import { useBlogAlternatesStore } from "@web/src/stores/blogAlternates";
import { useLocaleStore } from "@web/src/stores/locale";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";

export default function MobileLanguageDropdown() {
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const [selectedLocale, setSelectedLocale] = useState<Locale>(locale);

  const { setPreferredLocale, isEnglishOnlyRoute } = useLocaleStore();

  const effectiveLocale = isEnglishOnlyRoute(pathname)
    ? ("en" as Locale)
    : selectedLocale;

  const currentLanguage = useMemo(() => {
    const found = flags.find((l) => l.locale === effectiveLocale);
    return found || flags.find((l) => l.locale === "en");
  }, [effectiveLocale]);

  useEffect(() => {
    setSelectedLocale(locale);

    if (!isEnglishOnlyRoute(pathname)) {
      setPreferredLocale(locale);
    }
  }, [locale, pathname, setPreferredLocale, isEnglishOnlyRoute]);

  const changeLanguage = useCallback(
    (newLocale: Locale) => {
      setSelectedLocale(newLocale);

      useLocaleStore.getState().switchToLocale(newLocale, pathname);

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

  const t = useTranslations("COMMON");
  const isEnglishOnly = isEnglishOnlyRoute(pathname);

  return (
    <div className="w-full space-y-2">
      <p className="px-1 text-[11px] uppercase tracking-[0.14em] text-white/45">
        {t("LANGUAGE")}
      </p>

      <div className="rounded-xl border border-white/10 bg-[#0A0E17]/80 p-1.5">
        {isEnglishOnly ? (
          <div className="space-y-2">
            <Button
              isDisabled
              className="flex h-12 w-full items-center justify-between rounded-lg border border-white/5 bg-[#1A1D26]/80 px-3 text-white/90 opacity-70"
              variant="ghost"
            >
              <span className="flex items-center gap-2">
                {currentLanguage?.flag ? (
                  <Image
                    alt={currentLanguage.name}
                    className="h-6 w-6 object-cover"
                    src={currentLanguage.flag}
                  />
                ) : (
                  <GlobeIcon className="h-5 w-5" />
                )}
                <span className="text-sm font-medium">
                  {currentLanguage?.name || "English"}
                </span>
              </span>
              <span className="text-xs text-white/60">English Only</span>
            </Button>
            <p className="px-1 text-[11px] leading-relaxed text-white/35">
              {t("ENGLISH_ONLY_TOOLTIP") ||
                "This page is only available in English"}
            </p>
          </div>
        ) : (
          <Dropdown>
            <Button
              className="flex h-12 w-full items-center justify-between rounded-lg border border-white/5 bg-[#1A1D26]/80 px-3 text-white/90 transition-colors hover:border-accent/20 hover:bg-[#1A1D26]"
              variant="ghost"
            >
              <span className="flex items-center gap-2">
                {currentLanguage?.flag ? (
                  <Image
                    alt={currentLanguage.name}
                    className="h-6 w-6 object-cover"
                    src={currentLanguage.flag}
                  />
                ) : (
                  <GlobeIcon className="h-5 w-5" />
                )}
                <span className="text-sm font-medium">
                  {currentLanguage?.name || "English"}
                </span>
              </span>
              <span className="text-xs text-white/60">{t("CHANGE")}</span>
            </Button>
            <Dropdown.Popover
              className="z-50 min-w-44 rounded-xl border border-accent/20 bg-black/90 shadow-lg shadow-accent/5 backdrop-blur-md"
              placement="bottom start"
            >
              <Dropdown.Menu
                aria-label="Language options"
                onAction={(key) => {
                  changeLanguage(key as Locale);
                }}
              >
                {flags.map((item) => (
                  <Dropdown.Item
                    key={item.locale}
                    className={`rounded-lg px-3 py-2 text-white/80 transition-colors hover:bg-accent/10 hover:text-white ${
                      effectiveLocale === item.locale
                        ? "bg-accent/10 text-accent"
                        : ""
                    }`}
                    id={item.locale}
                    textValue={item.name}
                  >
                    <AnimatePresence initial={false} mode="wait">
                      <motion.div
                        key={item.locale}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex w-full items-center gap-2"
                        exit={{ opacity: 0, y: 5 }}
                        initial={{ opacity: 0, y: -5 }}
                        transition={{ duration: 0.2 }}
                      >
                        <div className="relative h-6 w-6 overflow-hidden rounded-full border border-gray-700/30">
                          <Image
                            alt={item.name}
                            className="h-full w-full object-cover"
                            src={item.flag}
                          />
                        </div>
                        <span className="text-sm font-medium">{item.name}</span>
                      </motion.div>
                    </AnimatePresence>
                  </Dropdown.Item>
                ))}
              </Dropdown.Menu>
            </Dropdown.Popover>
          </Dropdown>
        )}
      </div>
    </div>
  );
}
