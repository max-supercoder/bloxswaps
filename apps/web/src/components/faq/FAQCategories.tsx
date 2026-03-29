"use client";

import { Accordion, Button, Tabs } from "@heroui/react";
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
import { env } from "@web/env.mts";
import { useIsRTL } from "@web/src/hooks/util/useIsRTL";
import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import { type CSSProperties, type ReactNode, useMemo, useState } from "react";
import { FaDiscord } from "react-icons/fa";

const categoriesRaw = [
  { key: "general", labelKey: "CATEGORY_GENERAL", icon: QuestionIcon },
  { key: "trading", labelKey: "CATEGORY_TRADING", icon: ChartBarIcon },
  { key: "security", labelKey: "CATEGORY_SECURITY", icon: ShieldCheckIcon },
  { key: "items", labelKey: "CATEGORY_ITEMS", icon: PackageIcon },
  { key: "bot", labelKey: "CATEGORY_BOT", icon: CpuIcon },
] as const;

type CategoryKey = (typeof categoriesRaw)[number]["key"];

interface FAQItem {
  question: string;
  answer: ReactNode;
  categoryKey: CategoryKey;
}

interface FAQCategoriesProps {
  searchTerm: string;
  setSearchTerm: (searchTerm: string) => void;
}

function FAQDisclosure({
  answer,
  answerClassName,
  question,
  questionClassName,
  style,
}: {
  answer: ReactNode;
  answerClassName: string;
  question: string;
  questionClassName: string;
  style: CSSProperties;
}) {
  return (
    <Accordion.Item className="rounded-lg border border-grey/20 bg-dark-blue-two">
      <Accordion.Heading>
        <Accordion.Trigger
          aria-label={question}
          className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6 sm:py-4"
        >
          <p className={questionClassName} style={style}>
            {question}
          </p>
          <Accordion.Indicator className="shrink-0 text-white/40" />
        </Accordion.Trigger>
      </Accordion.Heading>
      <Accordion.Panel>
        <Accordion.Body className="px-4 pb-3 sm:px-6 sm:pb-4">
          <div className={`${answerClassName} pt-4`} style={style}>
            {answer}
          </div>
        </Accordion.Body>
      </Accordion.Panel>
    </Accordion.Item>
  );
}

export const FAQCategories = ({
  searchTerm,
  setSearchTerm,
}: FAQCategoriesProps) => {
  const t = useTranslations("PAGES.FAQ");
  const isRTL = useIsRTL();
  const dir = isRTL ? "rtl" : "ltr";
  const textStyle = isRTL
    ? ({ direction: "rtl", textAlign: "right" } satisfies CSSProperties)
    : {};
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryKey>("general");

  const categories = useMemo(
    () =>
      categoriesRaw.map((category) => ({
        ...category,
        label: t(category.labelKey),
      })),
    [t],
  );

  const allFaqItems: FAQItem[] = useMemo(() => {
    const itemsByCategory: Record<CategoryKey, Omit<FAQItem, "categoryKey">[]> =
      {
        general: [
          {
            question: t("QUESTIONS.Q1"),
            answer: t.rich("QUESTIONS.A1", {
              b: (text) => <strong className="text-white">{text}</strong>,
              br: () => <br />,
            }),
          },
          {
            question: t("QUESTIONS.Q4"),
            answer: t.rich("QUESTIONS.A4", {
              br: () => <br />,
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
              br: () => <br />,
              b: (text) => <b>{text}</b>,
              ol: (chunks) => <ol type="1">{chunks}</ol>,
              li: (chunks) => <li>{chunks}</li>,
            }),
          },
          {
            question: t("QUESTIONS.Q3"),
            answer: t.rich("QUESTIONS.A3", {
              br: () => <br />,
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

    return Object.entries(itemsByCategory).flatMap(([categoryKey, items]) =>
      items.map((item) => ({
        ...item,
        categoryKey: categoryKey as CategoryKey,
      })),
    );
  }, [t]);

  const filteredFaqItems = useMemo(() => {
    if (!searchTerm.trim()) {
      return [];
    }

    const normalizedQuery = searchTerm.trim().toLowerCase();
    return allFaqItems.filter(
      (item) =>
        item.question.toLowerCase().includes(normalizedQuery) ||
        String(item.answer).toLowerCase().includes(normalizedQuery),
    );
  }, [allFaqItems, searchTerm]);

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
  } as const;

  const accordionTitleClass =
    "text-base font-medium text-white/90 sm:text-lg md:text-xl";
  const accordionContentClass = "faq-answer text-sm text-zinc-400 sm:text-base";

  return (
    <section className="py-8 sm:py-10 md:py-12" dir={dir}>
      <AnimatePresence mode="wait">
        {!searchTerm.trim() ? (
          <motion.div
            key="categories"
            animate="visible"
            exit="exit"
            initial="hidden"
            variants={contentVariants}
          >
            <div className="mb-6 sm:mb-8 md:mb-10">
              <h2 className="mb-2 text-xl font-bold text-white sm:mb-3 sm:text-2xl md:mb-4 md:text-3xl">
                {t("ALL_QUESTIONS_TITLE")}
              </h2>
              <p className="text-sm text-zinc-400 sm:text-base">
                {t("BROWSE_BY_CATEGORY")}
              </p>
            </div>

            <div className="mb-6 sm:mb-8 md:mb-10">
              <Tabs
                className="w-full"
                selectedKey={selectedCategory}
                variant="secondary"
                onSelectionChange={(key) =>
                  setSelectedCategory(key as CategoryKey)
                }
              >
                <Tabs.ListContainer className="overflow-x-auto rounded-xl bg-dark-blue-two p-1">
                  <Tabs.List
                    aria-label={t("BROWSE_BY_CATEGORY")}
                    className="flex w-max min-w-full gap-2"
                  >
                    {categories.map((category) => {
                      const Icon = category.icon;

                      return (
                        <Tabs.Tab
                          key={category.key}
                          className="inline-flex min-w-fit items-center gap-2 rounded-lg border border-transparent px-3 py-2 text-sm font-medium text-white/75 transition-colors data-[selected=true]:border-accent data-[selected=true]:bg-accent/10 data-[selected=true]:text-accent sm:px-4 sm:text-base"
                          id={category.key}
                        >
                          <Icon className="h-4 w-4" />
                          {category.label}
                        </Tabs.Tab>
                      );
                    })}
                  </Tabs.List>
                </Tabs.ListContainer>

                {categories.map((category) => (
                  <Tabs.Panel
                    key={`${category.key}-panel`}
                    className="mt-6"
                    id={category.key}
                  >
                    <Accordion className="space-y-3 sm:space-y-4" hideSeparator>
                      {allFaqItems
                        .filter((item) => item.categoryKey === category.key)
                        .map((item) => (
                          <FAQDisclosure
                            key={`faq-${category.key}-${item.question}`}
                            answer={item.answer}
                            answerClassName={accordionContentClass}
                            question={item.question}
                            questionClassName={accordionTitleClass}
                            style={textStyle}
                          />
                        ))}
                    </Accordion>
                  </Tabs.Panel>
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
              <h2 className="mb-2 text-xl font-bold text-white sm:mb-3 sm:text-2xl md:mb-4 md:text-3xl">
                <span className="flex items-center">
                  <MagnifyingGlassIcon className="me-3 h-5 w-5 text-accent" />
                  {t("SEARCH_RESULTS_TITLE")}
                </span>
              </h2>
              <p className="text-sm text-zinc-400 sm:text-base">
                {t("SEARCH_RESULTS_COUNT", {
                  count: filteredFaqItems.length,
                  searchTerm,
                })}
              </p>
            </div>

            {filteredFaqItems.length > 0 ? (
              <Accordion className="space-y-3 sm:space-y-4" hideSeparator>
                {filteredFaqItems.map((item) => (
                  <FAQDisclosure
                    key={item.question}
                    answer={item.answer}
                    answerClassName={accordionContentClass}
                    question={item.question}
                    questionClassName={accordionTitleClass}
                    style={textStyle}
                  />
                ))}
              </Accordion>
            ) : (
              <div className="py-8 text-center sm:py-10">
                <p className="mb-4 text-sm text-zinc-400 sm:text-base">
                  {t("NO_RESULTS_FOUND")}
                </p>
                <Button
                  className="bg-accent/10 text-accent hover:bg-accent/20"
                  variant="ghost"
                  onPress={() => setSearchTerm("")}
                >
                  <ArrowsClockwiseIcon className="h-4 w-4" />
                  {t("CLEAR_SEARCH_BUTTON_TEXT")}
                </Button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative mt-10 overflow-hidden rounded-xl border border-[#5865F2]/30 bg-linear-to-r from-[#5865F2]/80 to-[#404EED]/80 p-4 sm:mt-12 sm:p-6 md:mt-16">
        <div className="relative z-10 flex flex-col items-center justify-between gap-4 sm:gap-6 md:flex-row">
          <div>
            <h3 className="mb-1 text-center text-lg font-bold text-white sm:mb-2 sm:text-xl md:text-start md:text-2xl">
              {t("DISCORD_SUPPORT_TITLE")}
            </h3>
            <p className="text-center text-sm text-zinc-200 sm:text-base md:text-start">
              {t("DISCORD_SUPPORT_PROMPT")}
            </p>
          </div>

          <a
            className="w-full rounded-xl bg-[#5865F2] text-white transition-colors hover:bg-[#404EED] md:w-auto"
            href={env.NEXT_PUBLIC_SITE_DISCORD}
            rel="noopener noreferrer"
            target="_blank"
          >
            <span className="inline-flex w-full items-center justify-center gap-2 px-4 py-2.5 font-semibold">
              <FaDiscord className="h-5 w-5" />
              {t("DISCORD_SUPPORT_BUTTON")}
              <ArrowSquareOutIcon className="h-4 w-4" />
            </span>
          </a>
        </div>
      </div>
    </section>
  );
};
