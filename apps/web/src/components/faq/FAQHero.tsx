"use client";

import { Button, Chip, Input } from "@heroui/react";
import { MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";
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
            <Input
              classNames={{
                base: "max-w-full h-auto",
                mainWrapper: "h-auto",
                innerWrapper:
                  "bg-inputColor border-grey/20 hover:border-grey/50 focus-within:border-accent rounded-xl px-4 py-2 h-14",
                input:
                  "text-white placeholder:text-zinc-500 text-sm sm:text-base border-none h-full",
              }}
              endContent={
                searchTerm && (
                  <Button
                    isIconOnly
                    aria-label={t("CLEAR_SEARCH_BUTTON_TEXT")}
                    className="text-zinc-400 hover:text-white p-0"
                    size="sm"
                    variant="light"
                    onPress={() => setSearchTerm("")}
                  >
                    <XIcon className="w-4 h-4" />
                  </Button>
                )
              }
              placeholder={t("SEARCH_PLACEHOLDER")}
              startContent={
                <MagnifyingGlassIcon className="text-zinc-500 w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              }
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
      </div>
    </section>
  );
};
