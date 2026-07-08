"use client";

import { cn } from "@heroui/react";
import {
  ArrowSquareOutIcon,
  CheckIcon,
  CopyIcon,
  CrownIcon,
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
        "animate-slide-fade-in flex flex-col gap-4 rounded-xl border bg-surface p-4 transition-colors duration-200",
        official
          ? "border-accent/30 hover:border-accent/50"
          : "border-border hover:border-surface-tertiary",
      )}
    >
      <div className="flex items-center gap-3">
        <div className="grid size-9 flex-none place-items-center rounded-lg bg-surface-secondary text-sm font-bold text-accent tabular-nums">
          {official ? <CrownIcon className="size-4.5" /> : index + 1}
        </div>
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
            {t(official ? "BADGE_OFFICIAL" : "BADGE_COMMUNITY")}
          </span>
          <h3 className="truncate text-lg font-semibold leading-tight tracking-[-0.01em] text-foreground">
            {name}
          </h3>
        </div>
      </div>

      <div className="flex gap-2.5">
        <Link
          href={server.url as Route}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent/90"
        >
          <GameControllerIcon className="size-4" />
          {t("JOIN")}
          <ArrowSquareOutIcon weight="bold" className="size-3.5" />
        </Link>
        <button
          type="button"
          onClick={() => copy(server.url)}
          className="inline-flex flex-none items-center justify-center gap-2 rounded-lg bg-default px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-tertiary"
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
