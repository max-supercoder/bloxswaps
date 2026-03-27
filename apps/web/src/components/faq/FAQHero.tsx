"use client";

import { Chip, SearchField } from "@heroui/react";
import { useTranslations } from "next-intl";
import type { Dispatch, SetStateAction } from "react";

interface FAQHeroProps {
  searchTerm: string;
  setSearchTerm: Dispatch<SetStateAction<string>>;
}

export const FAQHero = ({ searchTerm, setSearchTerm }: FAQHeroProps) => {
  const t = useTranslations("PAGES.FAQ");

  return (
    <section className="relative py-10 sm:py-12 md:py-16 lg:py-24">
      <div className="container mx-auto px-4 relative z-10">
        <div className="text-center max-w-3xl mx-auto">
          <Chip className="mb-3 sm:mb-4 bg-[#EA384D]/10 text-[#EA384D] font-medium text-xs sm:text-sm">
            {t("CHIP_TEXT")}
          </Chip>
          <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-white mb-3 sm:mb-4 md:mb-6 tracking-tight">
            {t("TITLE")}
          </h1>
          <p className="text-base sm:text-lg text-zinc-400 max-w-2xl mx-auto px-2 sm:px-0 text-pretty">
            {t("HERO_SUBTITLE")}
          </p>

          <div className="mt-6 sm:mt-8 md:mt-10 relative px-2 sm:px-4">
            <SearchField
              aria-label={t("SEARCH_PLACEHOLDER")}
              className="mx-auto w-full max-w-full"
              fullWidth
              value={searchTerm}
              variant="secondary"
              onChange={setSearchTerm}
            >
              <SearchField.Group className="mx-auto flex h-14 items-center rounded-xl border border-grey/20 bg-inputColor px-4 transition-colors hover:border-grey/50 focus-within:border-accent">
                <SearchField.SearchIcon className="h-4 w-4 shrink-0 text-zinc-500 sm:h-5 sm:w-5" />
                <SearchField.Input
                  className="h-full flex-1 bg-transparent px-3 text-sm text-white outline-none placeholder:text-zinc-500 sm:text-base"
                  placeholder={t("SEARCH_PLACEHOLDER")}
                />
                <SearchField.ClearButton
                  aria-label={t("CLEAR_SEARCH_BUTTON_TEXT")}
                  className="h-7 w-7 rounded text-zinc-400 transition-colors hover:text-white"
                  onPress={() => setSearchTerm("")}
                />
              </SearchField.Group>
            </SearchField>
          </div>
        </div>
      </div>
    </section>
  );
};
