"use client";

import { cn } from "@heroui/react";
import {
  ArrowSquareOutIcon,
  CheckIcon,
  CopyIcon,
  GameControllerIcon,
} from "@phosphor-icons/react";
import type { Route } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { TradingServer } from "../_data/tradingServers";

function useCopy() {
  const [copied, setCopied] = useState(false);

  const copy = (url: TradingServer["url"]) => {
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    });
  };

  return { copied, copy };
}

type ServerCardProps = {
  server: TradingServer;
  index: number;
  name: string;
  official?: boolean;
};

export default function ServerCard({
  server,
  index,
  name,
  official,
}: ServerCardProps) {
  const t = useTranslations("PAGES.TRADING_SERVERS");
  const { copied, copy } = useCopy();

  return (
    <div
      style={{ animationDelay: `${(index % 6) * 60}ms` }}
      className={cn(
        "animate-slide-fade-in relative flex flex-col gap-5 overflow-hidden rounded-2xl border bg-surface p-5 transition-colors duration-200",
        official
          ? "border-accent/30 hover:border-accent/50"
          : "border-border hover:border-surface-tertiary",
      )}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -top-1 right-1 select-none text-7xl font-black leading-none tracking-tighter text-white/4 tabular-nums"
      >
        {String(index + 1).padStart(2, "0")}
      </span>

      <div className="flex min-w-0 flex-col gap-1">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
          {t(official ? "BADGE_OFFICIAL" : "BADGE_COMMUNITY")}
        </span>
        <h3 className="truncate text-xl font-bold leading-tight tracking-[-0.01em] text-foreground">
          {name}
        </h3>
      </div>

      <div className="flex gap-2">
        <Link
          href={server.url as Route}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-linear-to-b from-accent to-accent/85 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-accent/20 transition-colors hover:from-accent/90 hover:to-accent/75"
        >
          <GameControllerIcon weight="fill" className="size-4" />
          {t("JOIN")}
          <ArrowSquareOutIcon weight="bold" className="size-3.5" />
        </Link>
        <button
          type="button"
          onClick={() => copy(server.url)}
          className="inline-flex flex-none items-center justify-center gap-2 rounded-lg border border-border bg-surface-secondary px-3 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-tertiary"
        >
          {copied ? (
            <CheckIcon weight="bold" className="size-4 text-success" />
          ) : (
            <CopyIcon weight="bold" className="size-4" />
          )}
          {copied ? t("COPIED") : t("COPY")}
        </button>
      </div>
    </div>
  );
}
