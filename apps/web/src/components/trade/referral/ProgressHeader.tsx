"use client";

import { CrownIcon } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import { useTranslations } from "next-intl";
import type { ProgressHeaderProps } from "./types/progress.types";

export const ProgressHeader: React.FC<ProgressHeaderProps> = ({
  title,
  subtitle,
}) => {
  const t = useTranslations("REFERRAL.PROGRESS.HEADER");
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className="flex items-center gap-2.5">
      <motion.div
        animate={
          prefersReducedMotion
            ? undefined
            : { scale: [1, 1.06, 1], opacity: [0.92, 1, 0.92] }
        }
        className="flex h-8 w-8 items-center justify-center rounded-md bg-yellow-400/15"
        transition={{
          duration: 3.5,
          repeat: Number.POSITIVE_INFINITY,
          ease: "easeInOut",
        }}
      >
        <CrownIcon className="h-4 w-4 text-yellow-300" weight="fill" />
      </motion.div>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold leading-tight text-white">
          {title || t("DEFAULT_TITLE")}
        </h3>
        <p className="text-[11px] leading-tight text-white/50">
          {subtitle || t("DEFAULT_SUBTITLE")}
        </p>
      </div>
    </div>
  );
};
