"use client";

import RadialGlow from "@web/src/app/[locale]/_components/common/RadialGlow";
import { useTranslations } from "next-intl";
import ServerCard from "./_components/ServerCard";
import { COMMUNITY_SERVERS, FEATURED_SERVER } from "./_data/tradingServers";

export default function TradingServersClient() {
  const t = useTranslations("PAGES.TRADING_SERVERS");

  return (
    <div className="relative overflow-hidden bg-background pb-28">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "repeating-linear-gradient(45deg, rgba(255,255,255,0.02) 0, rgba(255,255,255,0.02) 1px, transparent 1px, transparent 26px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.02) 0, rgba(255,255,255,0.02) 1px, transparent 1px, transparent 26px)",
          }}
        />
        <div className="absolute inset-x-0 top-0 h-96 bg-linear-to-b from-black/40 to-transparent" />
        <RadialGlow className="left-1/2 -top-28 size-[28rem] -translate-x-1/2 opacity-45" />
        <RadialGlow className="right-[8%] top-1/3 size-72 opacity-20" />
        <RadialGlow className="left-[6%] bottom-24 size-72 opacity-15" />
      </div>

      {/* HEADER */}
      <section className="relative px-9 pt-20 pb-14 text-center sm:px-16 xl:px-56 2xl:px-72">
        <div className="flex flex-col items-center gap-6">
          <h1 className="animate-slide-fade-in text-[clamp(2.25rem,5.5vw,4.5rem)] leading-[1.02] font-extrabold tracking-[-0.03em] text-foreground">
            {t.rich("HERO.TITLE", {
              accent: (chunks) => <span className="text-accent">{chunks}</span>,
            })}
          </h1>

          <span
            aria-hidden
            className="animate-hero-rule-draw -mt-1 h-0.5 w-36 rounded-full bg-linear-to-r from-transparent via-accent to-transparent [animation-delay:380ms]"
          />

          <p className="animate-slide-fade-in max-w-xl text-base leading-relaxed text-white/60 sm:text-lg [animation-delay:100ms]">
            {t("HERO.SUBTITLE")}
          </p>
        </div>
      </section>

      {/* SERVERS */}
      <section className="relative mt-6 px-9 sm:px-16 xl:px-40 2xl:px-56">
        <div className="flex items-center gap-6">
          <span className="h-px flex-1 bg-linear-to-l from-white/40 via-white/5 to-transparent" />
          <h2 className="text-center text-2xl font-semibold sm:text-3xl">
            {t("SERVERS_HEADING")}
          </h2>
          <span className="h-px flex-1 bg-linear-to-r from-accent/40 via-accent/5 to-transparent" />
        </div>
        <p className="mx-auto mt-4 max-w-xl text-center text-sm text-white/60">
          {t("SERVERS_SUBHEADING")}
        </p>

        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <ServerCard
            index={0}
            server={FEATURED_SERVER}
            official
            name={t("FEATURED.NAME")}
          />
          {COMMUNITY_SERVERS.map((server, index) => (
            <ServerCard
              key={server.id}
              index={index + 1}
              server={server}
              name={t("SERVER_NAME", { number: String(index + 1) })}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
