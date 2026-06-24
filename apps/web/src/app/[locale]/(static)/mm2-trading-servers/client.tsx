"use client";

import { Button, cn } from "@heroui/react";
import {
  ArrowSquareOutIcon,
  CheckIcon,
  CopyIcon,
  DevicesIcon,
  GameControllerIcon,
  ShieldCheckIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  COMMUNITY_SERVERS,
  FEATURED_SERVER,
  type TradingServer,
} from "./_data/tradingServers";

function useCopy() {
  const [copiedId, setCopiedId] = useState<TradingServer["id"] | null>(null);

  const copy = (server: TradingServer) => {
    navigator.clipboard.writeText(server.url).then(() => {
      setCopiedId(server.id);
      window.setTimeout(() => setCopiedId(null), 1500);
    });
  };

  return { copiedId, copy };
}

type ServerCardActionsProps = {
  server: TradingServer;
  copied: boolean;
  onCopy: (server: TradingServer) => void;
  joinLabel: string;
  copyLabel: string;
  copiedLabel: string;
};

function ServerCardActions({
  server,
  copied,
  onCopy,
  joinLabel,
  copyLabel,
  copiedLabel,
}: ServerCardActionsProps) {
  return (
    <div className="flex items-center gap-2">
      <a
        href={server.url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-accent px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent/90"
      >
        <GameControllerIcon className="h-4 w-4" weight="duotone" />
        {joinLabel}
        <ArrowSquareOutIcon className="h-3.5 w-3.5 opacity-70" />
      </a>
      <Button
        size="sm"
        variant="ghost"
        aria-label={copyLabel}
        className={cn(
          "py-4.5 shrink-0 bg-white/5 text-white/60 hover:text-white",
          copied && "text-emerald-400",
        )}
        onPress={() => onCopy(server)}
      >
        {copied ? (
          <>
            <CheckIcon className="h-4 w-4" />
            {copiedLabel}
          </>
        ) : (
          <>
            <CopyIcon className="h-4 w-4" />
            {copyLabel}
          </>
        )}
      </Button>
    </div>
  );
}

export default function TradingServersClient() {
  const t = useTranslations("PAGES.TRADING_SERVERS");
  const { copiedId, copy } = useCopy();

  return (
    <div className="relative mx-auto mt-14 min-h-screen max-w-6xl px-4 pb-16 sm:px-6 lg:px-8">
      <div className="absolute inset-0 bg-custom-radial opacity-10 pointer-events-none" />

      <div className="relative z-10">
        <p className="mb-5 inline-flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.13em] text-white/45">
          <span className="h-1.5 w-1.5 rounded-full bg-accent ring-4 ring-accent/10" />
          {t("HERO.EYEBROW")}
        </p>

        {/* Hero */}
        <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-14">
          <div>
            <h1 className="text-3xl font-bold text-white sm:text-4xl md:text-5xl">
              {t.rich("HERO.TITLE", {
                accent: (chunks) => (
                  <span className="text-accent">{chunks}</span>
                ),
              })}
            </h1>
            <p className="mt-4 max-w-xl text-base text-white/60 sm:text-lg">
              {t("HERO.SUBTITLE")}
            </p>
            <div className="mt-7 divide-y divide-white/8 border-y border-white/8">
              {[
                { icon: DevicesIcon, label: t("HERO.TAG_DEVICES") },
                { icon: UsersThreeIcon, label: t("HERO.TAG_ACTIVE") },
                { icon: ShieldCheckIcon, label: t("HERO.TAG_FREE") },
              ].map(({ icon: Icon, label }) => (
                <div
                  key={label}
                  className="flex items-center gap-3 py-3.5 text-sm font-medium text-white/85"
                >
                  <Icon
                    className="h-[18px] w-[18px] shrink-0 text-accent"
                    weight="duotone"
                  />
                  {label}
                </div>
              ))}
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            <div className="relative overflow-hidden rounded-2xl border border-white/8 bg-white/[0.03] p-6 sm:p-8">
              <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-accent to-accent/0" />
              <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold text-accent uppercase tracking-wide whitespace-nowrap">
                <ShieldCheckIcon
                  className="h-3.5 w-3.5 shrink-0"
                  weight="fill"
                />
                {t("FEATURED.BADGE")}
              </span>
              <h2 className="mt-5 text-2xl font-bold text-white">
                {t("FEATURED.NAME")}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                {t("FEATURED.DESCRIPTION")}
              </p>
              <div className="mt-5 flex gap-8">
                <div>
                  <div className="text-xl font-bold text-white">24/7</div>
                  <div className="text-[11px] uppercase tracking-wide text-white/45">
                    {t("FEATURED.STAT_MODERATED")}
                  </div>
                </div>
              </div>
              <div className="mt-6">
                <ServerCardActions
                  server={FEATURED_SERVER}
                  copied={copiedId === FEATURED_SERVER.id}
                  onCopy={copy}
                  joinLabel={t("JOIN")}
                  copyLabel={t("COPY")}
                  copiedLabel={t("COPIED")}
                />
              </div>
            </div>
          </motion.div>
        </div>

        {/* Community servers */}
        <div className="mt-16">
          <h2 className="text-xl font-bold text-white sm:text-2xl">
            {t("SERVERS_HEADING")}
          </h2>
          <p className="mt-1 text-sm text-white/50">
            {t("SERVERS_SUBHEADING")}
          </p>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {COMMUNITY_SERVERS.map((server, index) => (
              <div
                key={server.id}
                className={
                  "p-4 rounded-xl border border-white/8 bg-white/[0.02] transition-colors hover:border-white/15 hover:bg-white/[0.04]"
                }
              >
                <div className="mb-4 flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-sm font-bold text-accent">
                    {index + 1}
                  </span>
                  <span className="font-semibold text-white/90">
                    {t("SERVER_NAME", { number: String(index + 1) })}
                  </span>
                </div>
                <ServerCardActions
                  server={server}
                  copied={copiedId === server.id}
                  onCopy={copy}
                  joinLabel={t("JOIN")}
                  copyLabel={t("COPY")}
                  copiedLabel={t("COPIED")}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
