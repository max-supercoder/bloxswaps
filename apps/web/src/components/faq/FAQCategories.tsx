"use client";

import { Accordion, AccordionItem, Button, Tab, Tabs } from "@heroui/react";
import {
  ArrowSquareOutIcon,
  ArrowsClockwiseIcon,
  ChartBarIcon,
  CpuIcon,
  MagnifyingGlassIcon,
  PackageIcon,
  QuestionIcon,
  ShieldCheckIcon,
} from "@phosphor-icons/react";
import { env } from "@web/env.mjs";
import { useIsRTL } from "@web/src/hooks/util/useIsRTL";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { FaDiscord } from "react-icons/fa";

// Define categories for our FAQ
const categoriesRaw = [
  { key: "general", labelKey: "CATEGORY_GENERAL", icon: QuestionIcon },
  { key: "trading", labelKey: "CATEGORY_TRADING", icon: ChartBarIcon },
  { key: "security", labelKey: "CATEGORY_SECURITY", icon: ShieldCheckIcon },
  { key: "items", labelKey: "CATEGORY_ITEMS", icon: PackageIcon },
  { key: "bot", labelKey: "CATEGORY_BOT", icon: CpuIcon },
] as const;

// Define type for a single FAQ item
interface FAQItem {
  question: string;
  answer: string;
  categoryKey: string; // Add category key for icon lookup
}

// Define props for FAQCategories
interface FAQCategoriesProps {
  searchTerm: string;
  setSearchTerm: (searchTerm: string) => void;
}

export const FAQCategories = ({
  searchTerm,
  setSearchTerm,
}: FAQCategoriesProps) => {
  const t = useTranslations("PAGES.FAQ");
  const isRTL = useIsRTL();
  const dir = isRTL ? "rtl" : "ltr";
  const textStyle = isRTL
    ? { direction: "rtl" as const, textAlign: "right" as const }
    : {};
  const [selectedCategory, setSelectedCategory] = useState("general");

  const categories = useMemo(
    () =>
      categoriesRaw.map((cat) => ({
        ...cat,
        label: t(cat.labelKey),
      })),
    [t],
  );

  // Consolidate all FAQ items into a single array with category info
  const allFaqItems: FAQItem[] = useMemo(() => {
    const itemsByCategory = {
      general: [
        {
          question: t("QUESTIONS.Q1"),
          answer: t.rich("QUESTIONS.A1", {
            b: (text) => <strong className="text-white">{text}</strong>,
            br: (_text) => <br />,
          }),
        },
        {
          question: t("QUESTIONS.Q4"),
          answer: t.rich("QUESTIONS.A4", {
            br: (_text) => <br />,
          }),
        },
        { question: t("QUESTIONS.Q10"), answer: t.rich("QUESTIONS.A10") },
        { question: t("QUESTIONS.Q11"), answer: t.rich("QUESTIONS.A11") },
        { question: t("QUESTIONS.Q12"), answer: t.rich("QUESTIONS.A12") },
        { question: t("QUESTIONS.Q17"), answer: t.rich("QUESTIONS.A17") },
        { question: t("QUESTIONS.Q18"), answer: t.rich("QUESTIONS.A18") },
      ],
      trading: [
        {
          question: t("QUESTIONS.Q2"),
          answer: t.rich("QUESTIONS.A2", {
            br: (_text) => <br />, // maps <br></br> → <br />
            b: (chunks) => <b>{chunks}</b>, // maps {b}...{/b}
            ol: (chunks) => <ol type="1">{chunks}</ol>, // add attributes here, not in the ICU text
            li: (chunks) => <li>{chunks}</li>,
          }),
        },
        {
          question: t("QUESTIONS.Q3"),
          answer: t.rich("QUESTIONS.A3", {
            br: (_text) => <br />,
            ol: (children) => <ol className="list-decimal">{children}</ol>,
            li: (children) => <li className="text-white/90">{children}</li>,
            b: (text) => <strong className="text-white">{text}</strong>,
          }),
        },
        { question: t("QUESTIONS.Q5"), answer: t.rich("QUESTIONS.A5") },
        { question: t("QUESTIONS.Q13"), answer: t.rich("QUESTIONS.A13") },
        { question: t("QUESTIONS.Q14"), answer: t.rich("QUESTIONS.A14") },
        { question: t("QUESTIONS.Q21"), answer: t.rich("QUESTIONS.A21") },
        { question: t("QUESTIONS.Q25"), answer: t.rich("QUESTIONS.A25") },
      ],
      security: [
        { question: t("QUESTIONS.Q6"), answer: t.rich("QUESTIONS.A6") },
        { question: t("QUESTIONS.Q7"), answer: t.rich("QUESTIONS.A7") },
        { question: t("QUESTIONS.Q15"), answer: t.rich("QUESTIONS.A15") },
      ],
      items: [
        { question: t("QUESTIONS.Q8"), answer: t.raw("QUESTIONS.A8") },
        { question: t("QUESTIONS.Q9"), answer: t.raw("QUESTIONS.A9") },
      ],
      bot: [
        { question: t("QUESTIONS.Q16"), answer: t.raw("QUESTIONS.A16") },
        { question: t("QUESTIONS.Q19"), answer: t.raw("QUESTIONS.A19") },
        { question: t("QUESTIONS.Q20"), answer: t.raw("QUESTIONS.A20") },
        { question: t("QUESTIONS.Q22"), answer: t.raw("QUESTIONS.A22") },
        { question: t("QUESTIONS.Q23"), answer: t.raw("QUESTIONS.A23") },
        { question: t("QUESTIONS.Q24"), answer: t.raw("QUESTIONS.A24") },
      ],
    };

    // Flatten the structure and add category key
    return Object.entries(itemsByCategory).flatMap(([categoryKey, items]) =>
      items.map((item) => ({ ...item, categoryKey })),
    );
  }, [t]);

  // Filter items based on search term
  const filteredFaqItems = useMemo(() => {
    if (!searchTerm || searchTerm.trim().length === 0) return []; // Return empty if no search term
    const lowerCaseSearchTerm = searchTerm.trim().toLowerCase();
    return allFaqItems.filter(
      (item) =>
        item.question.toLowerCase().includes(lowerCaseSearchTerm) ||
        // Simple check on answer string; consider parsing HTML for more robust search
        item.answer.toString().toLowerCase().includes(lowerCaseSearchTerm),
    );
  }, [searchTerm, allFaqItems]);

  // Animation variants
  const contentVariants = {
    hidden: {
      opacity: 1,
      y: 0,
    },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.4,
        ease: "easeOut",
      },
    },
    exit: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.3,
        ease: "easeIn",
      },
    },
  };

  // Custom accordion item style
  const accordionItemClass =
    "py-3 sm:py-4 px-4 sm:px-6 mb-3 sm:mb-4 bg-dark-blue-two rounded-lg border border-grey/20 relative overflow-hidden";
  const accordionTitleClass =
    "text-white/90 text-base sm:text-lg md:text-xl font-medium relative z-10";
  const accordionContentClass =
    "faq-answer text-sm sm:text-base text-zinc-400 relative z-10";

  return (
    <section className="py-8 sm:py-10 md:py-12" dir={dir}>
      <AnimatePresence mode="wait">
        {!searchTerm || searchTerm.trim().length === 0 ? (
          <motion.div
            key="categories"
            animate="visible"
            exit="exit"
            initial="hidden"
            variants={contentVariants}
          >
            <div className="mb-6 sm:mb-8 md:mb-10">
              <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-white mb-2 sm:mb-3 md:mb-4">
                {t("ALL_QUESTIONS_TITLE")}
              </h2>
              <p className="text-sm sm:text-base text-zinc-400">
                {t("BROWSE_BY_CATEGORY")}
              </p>
            </div>

            <div className="mb-6 sm:mb-8 md:mb-10">
              <Tabs
                classNames={{
                  base: "w-full",
                  tab: "data-[selected=true]:text-accent data-[selected=true]:border-accent text-white text-sm sm:text-base min-w-fit px-3 sm:px-4",
                  tabContent: "group-data-[selected=true]:text-gray-500",
                  tabList:
                    "bg-dark-blue-two p-0 rounded-xl overflow-x-auto flex-nowrap w-full max-w-full",
                  cursor: "bg-accent",
                  panel: "py-4 sm:py-6",
                }}
                color="primary"
                selectedKey={selectedCategory}
                variant="underlined"
                onSelectionChange={(key) => setSelectedCategory(key as string)}
              >
                {categories.map((category) => (
                  <Tab
                    key={category.key}
                    title={
                      <div className="flex items-center">{category.label}</div>
                    }
                  >
                    <div className="mt-2">
                      <Accordion className="p-0" showDivider={false}>
                        {allFaqItems
                          .filter((item) => item.categoryKey === category.key)
                          .map((item) => (
                            <AccordionItem
                              key={`faq-${category.key}-${item.question}`}
                              aria-label={item.question}
                              className={accordionItemClass}
                              title={
                                <p
                                  className={accordionTitleClass}
                                  style={textStyle}
                                >
                                  {item.question}
                                </p>
                              }
                            >
                              <div
                                className={accordionContentClass}
                                style={textStyle}
                              >
                                {item.answer}
                              </div>
                            </AccordionItem>
                          ))}
                      </Accordion>
                    </div>
                  </Tab>
                ))}
              </Tabs>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="search-results"
            animate="visible"
            exit="exit"
            initial="hidden"
            variants={contentVariants}
          >
            <div className="mb-6 sm:mb-8 md:mb-10">
              <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-white mb-2 sm:mb-3 md:mb-4">
                <div className="flex items-center">
                  <MagnifyingGlassIcon className="me-3 h-5 w-5 text-accent" />
                  {t("SEARCH_RESULTS_TITLE")}
                </div>
              </h2>
              <p className="text-sm sm:text-base text-zinc-400">
                {t("SEARCH_RESULTS_COUNT", {
                  count: filteredFaqItems.length,
                  searchTerm,
                })}
              </p>
            </div>
            {filteredFaqItems.length > 0 ? (
              <Accordion className="p-0" showDivider={false}>
                {filteredFaqItems.map((item) => (
                  <AccordionItem
                    key={item.question}
                    aria-label={item.question}
                    className={accordionItemClass}
                    title={
                      <p className={accordionTitleClass} style={textStyle}>
                        {item.question}
                      </p>
                    }
                  >
                    <div className={accordionContentClass} style={textStyle}>
                      {item.answer}
                    </div>
                  </AccordionItem>
                ))}
              </Accordion>
            ) : (
              <div className="text-center py-8 sm:py-10">
                <p className="text-zinc-400 text-sm sm:text-base mb-4">
                  {t("NO_RESULTS_FOUND")}
                </p>
                <Button
                  className="text-accent bg-accent/10 hover:bg-accent/20"
                  color="primary"
                  startContent={<ArrowsClockwiseIcon className="h-4 w-4" />}
                  variant="flat"
                  onPress={() => setSearchTerm("")}
                >
                  {t("CLEAR_SEARCH_BUTTON_TEXT")}
                </Button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Contact Support section */}
      <div className="mt-10 sm:mt-12 md:mt-16 p-4 sm:p-6 bg-linear-to-r from-[#5865F2]/80 to-[#404EED]/80 rounded-xl border border-[#5865F2]/30 relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-4 sm:gap-6">
          <div>
            <h3 className="text-lg sm:text-xl md:text-2xl font-bold text-white mb-1 sm:mb-2 text-center md:text-start">
              {t("DISCORD_SUPPORT_TITLE")}
            </h3>
            <p className="text-sm sm:text-base text-zinc-200 text-center md:text-start">
              {t("DISCORD_SUPPORT_PROMPT")}
            </p>
          </div>
          <Button
            as="a"
            className="w-full md:w-auto bg-[#5865F2] hover:bg-[#404EED] text-white font-semibold"
            color="primary"
            endContent={<ArrowSquareOutIcon className="h-4 w-4 ml-1" />}
            href={env.NEXT_PUBLIC_SITE_DISCORD}
            rel="noopener noreferrer"
            startContent={<FaDiscord className="h-5 w-5" />}
            target="_blank"
          >
            {t("DISCORD_SUPPORT_BUTTON")}
          </Button>
        </div>
      </div>
    </section>
  );
};
