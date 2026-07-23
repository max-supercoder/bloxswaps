"use client";

import { cn } from "@heroui/react";
import { ArrowLeftIcon, ArrowRightIcon } from "@phosphor-icons/react";
import type { Route } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";

interface BlogPaginationProps {
  page: number;
  totalPages: number;
  basePath: string;
  query?: string;
}

const BUTTON_BASE =
  "inline-flex h-9 sm:h-10 items-center gap-2 px-3 sm:px-4 rounded-lg bg-dark-blue-two border text-sm font-medium rtl:flex-row-reverse";
const BUTTON_ENABLED =
  "border-blueGrey/20 text-white hover:border-accent/40 hover:text-accent-hover transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const BUTTON_DISABLED = "border-blueGrey/10 text-white/30 cursor-not-allowed";

export default function BlogPagination({
  page,
  totalPages,
  basePath,
  query,
}: BlogPaginationProps) {
  const t = useTranslations("COMMON");

  if (totalPages <= 1) return null;

  const getPageHref = (target: number): Route => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (target > 1) params.set("page", String(target));
    const qs = params.toString();
    return (qs ? `${basePath}?${qs}` : basePath) as Route;
  };

  return (
    <div className="flex items-center justify-center gap-4 pt-12 text-white">
      {page <= 1 ? (
        <span aria-disabled="true" className={cn(BUTTON_BASE, BUTTON_DISABLED)}>
          <ArrowLeftIcon size={16} className="rtl:rotate-180" />
          <span className="hidden sm:inline">{t("PAGINATION.PREV_LABEL")}</span>
        </span>
      ) : (
        <Link
          href={getPageHref(page - 1)}
          rel="prev"
          aria-label={t("PAGINATION.PREVIOUS")}
          className={cn(BUTTON_BASE, BUTTON_ENABLED)}
        >
          <ArrowLeftIcon size={16} className="rtl:rotate-180" />
          <span className="hidden sm:inline">{t("PAGINATION.PREV_LABEL")}</span>
        </Link>
      )}

      <span className="text-sm text-white/50 tabular-nums">
        {page} / {totalPages}
      </span>

      {page >= totalPages ? (
        <span aria-disabled="true" className={cn(BUTTON_BASE, BUTTON_DISABLED)}>
          <span className="hidden sm:inline">{t("PAGINATION.NEXT_LABEL")}</span>
          <ArrowRightIcon size={16} className="rtl:rotate-180" />
        </span>
      ) : (
        <Link
          href={getPageHref(page + 1)}
          rel="next"
          aria-label={t("PAGINATION.NEXT")}
          className={cn(BUTTON_BASE, BUTTON_ENABLED)}
        >
          <span className="hidden sm:inline">{t("PAGINATION.NEXT_LABEL")}</span>
          <ArrowRightIcon size={16} className="rtl:rotate-180" />
        </Link>
      )}
    </div>
  );
}
