"use client";

import {
  ArrowSquareOutIcon,
  CheckIcon,
  CopyIcon,
  GameControllerIcon,
} from "@phosphor-icons/react";
import GlareSweep from "@web/src/components/ui/common/GlareSweep";
import Image from "next/image";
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

const stripProtocol = (url: TradingServer["url"]) =>
  url.replace(/^https:\/\/(?:www\.)?/, "");

type ServerCardProps = {
  server: TradingServer;
  number: string;
  label: string;
  name: string;
  copied: boolean;
  onCopy: (server: TradingServer) => void;
  joinLabel: string;
  copyLabel: string;
};

function ServerCard({
  server,
  number,
  label,
  name,
  copied,
  onCopy,
  joinLabel,
  copyLabel,
}: ServerCardProps) {
  return (
    <div className="relative flex flex-col gap-3 overflow-hidden rounded-xl border border-border bg-grad-1 p-5 shadow-custom transition-transform hover:-translate-y-0.5">
      <span
        aria-hidden
        className="absolute inset-x-0 top-0 h-[3px] bg-bright-red"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute end-[14px] top-[10px] scale-x-[0.8] select-none text-[56px] font-black leading-none tracking-[-0.01em] tabular-nums text-white/[0.06]"
      >
        {number}
      </span>
      <div className="relative flex flex-col gap-1 pe-16">
        <span className="text-[10px] font-bold uppercase leading-none tracking-[0.16em] text-muted">
          {label}
        </span>
        <span className="truncate text-[17px] font-extrabold leading-tight">
          {name}
        </span>
      </div>
      <button
        type="button"
        title={copyLabel}
        onClick={() => onCopy(server)}
        className="flex items-center gap-2 rounded-md border border-border bg-background px-[11px] py-2 font-mono text-muted transition-colors hover:text-foreground active:scale-[0.98]"
      >
        <span className="min-w-0 flex-1 truncate text-start text-[11px]">
          {stripProtocol(server.url)}
        </span>
        {copied ? (
          <CheckIcon className="size-3 shrink-0 text-success" weight="bold" />
        ) : (
          <CopyIcon className="size-3 shrink-0" />
        )}
      </button>
      <a
        href={server.url}
        target="_blank"
        rel="nofollow noopener noreferrer"
        className="flex items-center justify-center gap-2 rounded-md bg-default px-3.5 py-2.5 text-[13.5px] font-bold text-foreground transition-colors hover:bg-grey active:scale-[0.97]"
      >
        {joinLabel}
        <ArrowSquareOutIcon className="size-3.5" />
      </a>
    </div>
  );
}

export default function TradingServersClient() {
  const t = useTranslations("PAGES.TRADING_SERVERS");
  const { copiedId, copy } = useCopy();
  const featuredCopied = copiedId === FEATURED_SERVER.id;

  return (
    <div className="pb-4">
      {/* Hero */}
      <section className="relative overflow-hidden px-4 pt-16 pb-14 text-center sm:px-6 sm:pt-21">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(46%_110%_at_50%_0%,oklch(from_var(--accent)_l_c_h/0.13)_0%,transparent_100%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[url('/svg/patterns/dotted-pattern-circular-grid.svg')] bg-[position:center_-320px] bg-[length:900px] bg-no-repeat opacity-5" />
        <div className="relative mx-auto flex max-w-[1240px] flex-col items-center gap-5">
          <h1 className="text-4xl font-black uppercase leading-[1.05] tracking-[-0.015em] text-white sm:text-5xl lg:text-[4rem]">
            {t.rich("HERO.TITLE", {
              accent: (chunks) => <span className="text-accent">{chunks}</span>,
            })}
          </h1>
          <span aria-hidden className="h-[3px] w-14 rounded-full bg-accent" />
          <p className="max-w-[560px] text-base leading-relaxed text-muted text-pretty">
            {t("HERO.SUBTITLE")}
          </p>
        </div>
      </section>

      {/* Featured BloxSwaps server */}
      <section className="mx-auto max-w-[1240px] px-4 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-overlay p-6 shadow-[var(--overlay-shadow)] sm:p-8 lg:py-8 lg:ps-12 lg:pe-[26rem]">
          <div className="pointer-events-none absolute inset-0 bg-custom-radial" />
          <div className="pointer-events-none absolute inset-0 bg-[url('/svg/patterns/lines-grid-diamonds.svg')] bg-[position:right] bg-[length:auto_100%] bg-no-repeat opacity-10" />
          <div className="relative flex flex-col items-start gap-3.5">
            <h2 className="text-2xl font-bold leading-tight tracking-[-0.005em] text-white sm:text-3xl lg:text-[38px]">
              {t("FEATURED.NAME")}
            </h2>
            <p className="max-w-[600px] text-base leading-relaxed text-muted text-pretty">
              {t("FEATURED.DESCRIPTION")}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-3">
              <a
                href={FEATURED_SERVER.url}
                target="_blank"
                rel="nofollow noopener noreferrer"
                className="relative inline-flex items-center gap-2.5 rounded-xl bg-btn-grad px-[26px] py-3.5 text-[15px] font-semibold text-white shadow-[0_6px_24px_-8px_rgba(234,56,77,0.55)] transition-[filter] hover:brightness-110 active:scale-[0.97]"
              >
                <GameControllerIcon className="size-[17px]" weight="fill" />
                {t("JOIN")}
                <GlareSweep duration={5} />
              </a>
              <button
                type="button"
                onClick={() => copy(FEATURED_SERVER)}
                className="inline-flex items-center gap-2 rounded-xl bg-default px-5 py-3.5 text-[14.5px] font-semibold text-foreground transition-colors hover:bg-grey active:scale-[0.97]"
              >
                {featuredCopied ? (
                  <>
                    <CheckIcon
                      className="size-[15px] text-success"
                      weight="bold"
                    />
                    {t("COPIED")}
                  </>
                ) : (
                  <>
                    <CopyIcon className="size-[15px]" />
                    {t("COPY")}
                  </>
                )}
              </button>
            </div>
          </div>
          <Image
            src="/images/homepage/Weapons.png"
            alt="Weapons"
            width={460}
            height={416}
            className="pointer-events-none absolute end-2 top-1/2 hidden h-auto w-[380px] max-w-none -translate-y-1/2 drop-shadow-[0_20px_40px_rgba(0,0,0,0.5)] lg:block"
          />
        </div>
      </section>

      {/* Community servers */}
      <section className="mx-auto max-w-[1240px] px-4 py-16 sm:px-6 sm:py-20">
        <div className="mb-8 flex flex-col items-center gap-2.5 text-center">
          <h2 className="text-2xl font-black uppercase leading-[1.1] tracking-[-0.005em] text-white sm:text-[34px]">
            {t.rich("SERVERS_HEADING", {
              accent: (chunks) => <span className="text-accent">{chunks}</span>,
            })}
          </h2>
          <p className="text-sm text-muted">{t("SERVERS_SUBHEADING")}</p>
        </div>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {COMMUNITY_SERVERS.map((server, index) => {
            const number = String(index + 1);
            const paddedNumber = number.padStart(2, "0");

            return (
              <ServerCard
                key={server.id}
                server={server}
                number={paddedNumber}
                label={t("SERVER_LABEL", { number: paddedNumber })}
                name={t("SERVER_NAME", { number })}
                copied={copiedId === server.id}
                onCopy={copy}
                joinLabel={t("JOIN")}
                copyLabel={t("COPY")}
              />
            );
          })}
        </div>
      </section>
    </div>
  );
}
