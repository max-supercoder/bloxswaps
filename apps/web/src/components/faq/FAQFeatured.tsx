"use client";

import { Card, CardBody } from "@heroui/react";
import { ChartBarIcon, InfoIcon, ShieldCheckIcon } from "@phosphor-icons/react";
import { useIsRTL } from "@web/src/hooks/util/useIsRTL";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

interface FeaturedQuestionProps {
  title: string;
  content: ReactNode;
  iconType: "info" | "chart" | "shield";
  dir?: "ltr" | "rtl";
}

interface FAQFeaturedProps {
  searchTerm: string;
}

// Large watermark icons
const WatermarkIcon = ({ type }: { type: "info" | "chart" | "shield" }) => {
  const iconSize =
    "w-[140px] h-[140px] sm:w-[160px] sm:h-[160px] md:w-[180px] md:h-[180px]";
  const iconClasses = `${iconSize} opacity-[0.25] stroke-[1.2] text-accent`;

  switch (type) {
    case "info":
      return <InfoIcon className={iconClasses} />;
    case "chart":
      return <ChartBarIcon className={iconClasses} />;
    case "shield":
      return <ShieldCheckIcon className={iconClasses} />;
    default:
      return null;
  }
};

const FeaturedQuestion = ({
  title,
  content,
  iconType,
  dir,
}: FeaturedQuestionProps) => {
  const isRTL = useIsRTL();
  return (
    <Card className="bg-dark-blue-two hover:bg-dark-blue-two/80 border-grey/20 transition-all duration-300 h-full relative overflow-hidden">
      {/* Background watermark icon */}
      <div
        className={`absolute bottom-0 z-0 transform translate-y-1/4 ${isRTL ? "left-0 -translate-x-1/4" : "right-0 translate-x-1/4"}`}
      >
        <WatermarkIcon type={iconType} />
      </div>

      <CardBody className="p-4 sm:p-5 md:p-6 relative z-10">
        <div
          style={{
            direction: dir,
            textAlign: isRTL ? "right" : "left",
          }}
        >
          <h3 className="text-lg sm:text-xl font-semibold text-white mb-2 sm:mb-3">
            {title}
          </h3>
          <div className="text-sm sm:text-base text-zinc-400 line-clamp-6">
            {content}
          </div>
        </div>
      </CardBody>
    </Card>
  );
};

export const FAQFeatured = ({ searchTerm }: FAQFeaturedProps) => {
  const t = useTranslations("PAGES.FAQ");
  const isRTL = useIsRTL();
  const dir = isRTL ? "rtl" : "ltr";

  const featuredQuestions = [
    {
      title: t("QUESTIONS.Q1"),
      content: t.rich("QUESTIONS.A1", {
        b: (text) => <strong className="text-white">{text}</strong>,
        br: (_text) => <br />,
      }),
      iconType: "info" as const,
    },
    {
      title: t("QUESTIONS.Q2"),
      content: t.rich("QUESTIONS.A2", {
        b: (text) => <strong className="text-white">{text}</strong>,
        br: (_text) => <br />,
        ol: (children) => <ol className="list-decimal">{children}</ol>,
        li: (children) => <li className="text-white/90">{children}</li>,
      }),
      iconType: "chart" as const,
    },
    {
      title: t("QUESTIONS.Q4"),
      content: t.rich("QUESTIONS.A4", {
        br: (_text) => <br />,
      }),
      iconType: "shield" as const,
    },
  ];

  // Animation variants
  const containerVariants = {
    hidden: {
      opacity: 0,
      height: 0,
      marginBottom: 0,
    },
    visible: {
      opacity: 1,
      height: "auto",
      marginBottom: 48,
      transition: {
        opacity: { duration: 0.3 },
        height: { duration: 0.4 },
      },
    },
    exit: {
      opacity: 0,
      height: 0,
      marginBottom: 0,
      transition: {
        opacity: { duration: 0.2 },
        height: { duration: 0.3 },
      },
    },
  };

  return (
    <AnimatePresence>
      {(!searchTerm || searchTerm.length === 0) && (
        <motion.section
          animate="visible"
          className="overflow-hidden"
          dir={dir}
          exit="exit"
          initial="hidden"
          variants={containerVariants}
        >
          <div className="mb-5 sm:mb-6 md:mb-8">
            <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-white mb-2 sm:mb-3 md:mb-4">
              {t("POPULAR_QUESTIONS_TITLE")}
            </h2>
            <p className="text-sm sm:text-base text-zinc-400">
              {t("POPULAR_QUESTIONS_SUBTITLE")}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {featuredQuestions.map((question) => (
              <FeaturedQuestion
                key={question.title}
                content={question.content}
                dir={dir}
                iconType={question.iconType}
                title={question.title}
              />
            ))}
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
};
