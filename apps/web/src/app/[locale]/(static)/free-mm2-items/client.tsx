"use client";

import type { GiveawayResponseDto } from "@bloxswaps/dto";
import { cn, ScrollShadow, type ScrollShadowVisibility } from "@heroui/react";
import {
  CaretLeftIcon,
  CaretRightIcon,
  CheckCircleIcon,
  GiftIcon,
} from "@phosphor-icons/react";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { ShinyText } from "@web/src/components/ui/ShinyText";
import { useGiveawayFeed } from "@web/src/hooks/giveaway/useGiveawayQueries";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { GiveawayCard } from "./_components/GiveawayCard";
import { GiveawayDetail } from "./_components/GiveawayDetail";
import { isEnded } from "./_components/giveaway-utils";
import { RecentWinners } from "./_components/RecentWinners";

function GiveawayHero() {
  const t = useTranslations("GIVEAWAY.HERO");
  return (
    <div className="relative mb-12 flex flex-col items-center overflow-hidden py-12 text-center sm:py-16">
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-1/2 -z-10 -translate-y-1/2 select-none text-center text-[24vw] font-black leading-none tracking-tighter text-white/[0.025]"
      >
        FREE
      </span>
      <h1 className="relative text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
        <ShinyText
          text={t("TITLE")}
          speed={3}
          color="#b5b5b5"
          shineColor="#ffffff"
        />
      </h1>
      <p className="relative mt-3 max-w-xl text-sm text-muted sm:text-base">
        {t("SUBTITLE")}
      </p>
      <div className="relative mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs font-medium text-muted">
        <span className="inline-flex items-center gap-1.5">
          <GiftIcon className="size-3.5 text-accent" weight="fill" />
          {t("BADGE_DAILY")}
        </span>
        <span aria-hidden className="size-1 rounded-full bg-muted/40" />
        <span className="inline-flex items-center gap-1.5">
          <CheckCircleIcon className="size-3.5 text-success" weight="fill" />
          {t("BADGE_FREE")}
        </span>
        <span aria-hidden className="size-1 rounded-full bg-muted/40" />
        <span className="inline-flex items-center gap-1.5">
          <CoinIcon className="size-3.5" />
          {t("BADGE_INSTANT")}
        </span>
      </div>
    </div>
  );
}

function GiveawayEmpty() {
  const t = useTranslations("GIVEAWAY.EMPTY");
  return (
    <div className="relative flex flex-col items-center overflow-hidden py-20 text-center">
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-1/2 -z-10 -translate-y-1/2 select-none text-center text-[22vw] font-black leading-none tracking-tighter text-white/[0.03]"
      >
        SOON
      </span>
      <GiftIcon className="size-10 text-muted/50" weight="duotone" />
      <h2 className="mt-4 text-lg font-semibold text-white">{t("TITLE")}</h2>
      <p className="mt-1 text-sm text-muted">{t("DESCRIPTION")}</p>
    </div>
  );
}

function GiveawaySkeleton() {
  return (
    <div className="flex gap-4 overflow-hidden">
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="h-80 w-[280px] shrink-0 animate-pulse rounded-2xl border border-border bg-surface"
        />
      ))}
    </div>
  );
}

function GiveawayError() {
  const t = useTranslations("GIVEAWAY.ERROR");
  return (
    <div className="py-20 text-center">
      <h2 className="text-lg font-semibold text-white">{t("TITLE")}</h2>
      <p className="mt-1 text-sm text-muted">{t("DESCRIPTION")}</p>
    </div>
  );
}

const ARROW_CLASS =
  "absolute top-1/2 z-10 grid size-9 -translate-y-1/2 place-items-center rounded-full border border-border bg-overlay text-white transition-colors hover:border-accent/60 hover:text-accent";

function GiveawayCarousel({
  giveaways,
  onSelect,
}: {
  giveaways: GiveawayResponseDto[];
  onSelect: (id: GiveawayResponseDto["id"]) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [visibility, setVisibility] = useState<ScrollShadowVisibility>("none");

  const scrollByViewport = (direction: 1 | -1) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: "smooth" });
  };

  const canScrollLeft = visibility === "left" || visibility === "both";
  const canScrollRight = visibility === "right" || visibility === "both";

  return (
    <div className="relative">
      <ScrollShadow
        ref={scrollRef}
        hideScrollBar
        orientation="horizontal"
        onVisibilityChange={setVisibility}
        className={cn(
          "flex snap-x gap-4 pb-1",
          visibility === "none" && "justify-center",
        )}
      >
        {giveaways.map((giveaway) => (
          <GiveawayCard
            key={giveaway.id}
            giveaway={giveaway}
            onSelect={onSelect}
          />
        ))}
      </ScrollShadow>

      {canScrollLeft ? (
        <button
          type="button"
          aria-label="Scroll left"
          className={cn(ARROW_CLASS, "-left-3")}
          onClick={() => scrollByViewport(-1)}
        >
          <CaretLeftIcon size={18} weight="bold" />
        </button>
      ) : null}

      {canScrollRight ? (
        <button
          type="button"
          aria-label="Scroll right"
          className={cn(ARROW_CLASS, "-right-3")}
          onClick={() => scrollByViewport(1)}
        >
          <CaretRightIcon size={18} weight="bold" />
        </button>
      ) : null}
    </div>
  );
}

export default function GiveawayPageClient({
  initialGiveaways,
}: {
  initialGiveaways?: GiveawayResponseDto[];
}) {
  const locale = useLocale();
  const {
    data: giveaways,
    isLoading,
    isError,
  } = useGiveawayFeed(locale, initialGiveaways);
  const [selectedId, setSelectedId] = useState<
    GiveawayResponseDto["id"] | null
  >(null);

  const list = giveaways ?? [];
  // Surface live and upcoming giveaways; ended ones live in Recent winners.
  const active = list.filter((giveaway) => !isEnded(giveaway));
  const selected = list.find((giveaway) => giveaway.id === selectedId) ?? null;

  return (
    <main className="bg-primary relative min-h-screen pb-20">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          backgroundImage:
            "radial-gradient(42% 55% at 100% 36%, color-mix(in oklch, var(--accent) 24%, transparent), transparent 72%)",
        }}
      />
      <div className="from-primary absolute right-0 bottom-0 left-0 z-0 h-1/2 bg-linear-to-t to-transparent" />

      <div className="container relative z-10 mx-auto max-w-6xl px-4 pt-10">
        <GiveawayHero />

        {isLoading ? (
          <GiveawaySkeleton />
        ) : isError ? (
          <GiveawayError />
        ) : (
          <div className="space-y-14">
            {active.length > 0 ? (
              <GiveawayCarousel giveaways={active} onSelect={setSelectedId} />
            ) : (
              <GiveawayEmpty />
            )}

            <RecentWinners />

            <GiveawayDetail
              giveaway={selected}
              isOpen={selectedId !== null}
              onOpenChange={(open) => {
                if (!open) setSelectedId(null);
              }}
            />
          </div>
        )}
      </div>
    </main>
  );
}
