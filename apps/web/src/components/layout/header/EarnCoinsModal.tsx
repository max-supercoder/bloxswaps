"use client";

import { Modal } from "@heroui/react";
import {
  ArrowUpIcon,
  DiscordLogoIcon,
  GiftIcon,
  PackageIcon,
} from "@phosphor-icons/react";
import env from "@web/env.mts";
import AnimatedImage from "@web/src/components/ui/common/AnimatedImage";
import { Link } from "@web/src/i18n/navigation";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

interface EarnCoinsModalProps {
  trigger: ReactNode;
}

export default function EarnCoinsModal({ trigger }: EarnCoinsModalProps) {
  const t = useTranslations("EARN_COINS_MODAL");

  return (
    <Modal>
      <Modal.Trigger>{trigger}</Modal.Trigger>
      <Modal.Backdrop className="bg-black/60 backdrop-blur-sm" variant="opaque">
        <Modal.Container
          className="mx-auto w-full max-w-[360px]"
          placement="center"
        >
          <Modal.Dialog className="relative overflow-hidden rounded-[14px] border border-white/8 bg-[#0c0f18] p-0 shadow-none">
            <Modal.CloseTrigger className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-[12px] text-white/50 transition-colors hover:bg-white/5 hover:text-white" />
            {/* Header */}
            <div className="px-5 pb-3 pt-5">
              <p className="text-sm font-semibold text-white/90">
                {t("TITLE")}
              </p>
              <p className="mt-0.5 text-xs text-white/30">{t("SUBTITLE")}</p>
            </div>

            <div className="h-px w-full bg-white/5" />

            {/* Clean row-based list */}
            <div className="px-3 py-2">
              {/* Discord */}
              <a
                className="group flex cursor-pointer items-center gap-3 rounded-[12px] px-2 py-2.5 transition-colors hover:bg-white/4"
                href={env.NEXT_PUBLIC_SITE_DISCORD}
                rel="noopener noreferrer"
                target="_blank"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#5865F2]/10">
                  <DiscordLogoIcon
                    className="text-[#5865F2]"
                    size={16}
                    weight="fill"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-white/80">
                    {t("DISCORD.TITLE")}
                  </p>
                  <p className="mt-px text-[11px] leading-snug text-white/25">
                    {t("DISCORD.DESCRIPTION")}
                  </p>
                </div>
                <ArrowUpIcon
                  className="shrink-0 text-white/15 transition-colors group-hover:text-white/30"
                  size={13}
                />
              </a>

              <div className="mx-2 h-px bg-white/4" />

              {/* Affiliate */}
              <Link
                className="group flex cursor-pointer items-start gap-3 rounded-[12px] px-2 py-2.5 transition-colors hover:bg-white/4"
                href={{ pathname: "/profile", query: { tab: "affiliate" } }}
              >
                <div className="mt-px flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-yellow-500/8">
                  <GiftIcon
                    className="text-yellow-500/70"
                    size={16}
                    weight="fill"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-white/80">
                    {t("CREATOR.TITLE")}
                  </p>
                  <p className="mt-px text-[11px] leading-snug text-white/25">
                    {t("CREATOR.DESCRIPTION")}
                  </p>
                  {/* Milestones as compact inline chips */}
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {[
                      { amount: "100", reward: "5" },
                      { amount: "500", reward: "25" },
                      { amount: "1K", reward: "50" },
                    ].map((m) => (
                      <span
                        key={m.amount}
                        className="inline-flex items-center gap-1 rounded bg-white/3 px-1.5 py-0.5 text-[10px] text-white/30"
                      >
                        <AnimatedImage
                          alt="coin"
                          height={10}
                          src="/images/coin.png"
                          width={10}
                        />
                        {m.amount}
                        <span className="text-yellow-500/50">+{m.reward}</span>
                      </span>
                    ))}
                  </div>
                  <p className="mt-1.5 text-[11px] leading-snug text-white/25">
                    {t("CREATOR.CREATE_CODE")}
                  </p>
                </div>
              </Link>

              <div className="mx-2 h-px bg-white/4" />

              {/* Deposit */}
              <a
                className="group flex cursor-pointer items-center gap-3 rounded-[12px] px-2 py-2.5 transition-colors hover:bg-white/4"
                href={`https://youtu.be/${env.NEXT_PUBLIC_TUTORIAL_YOUTUBE_VIDEO_ID}`}
                rel="noopener noreferrer"
                target="_blank"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/4">
                  <PackageIcon
                    className="text-white/40"
                    size={16}
                    weight="fill"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-white/80">
                    {t("DEPOSIT.TITLE")}
                  </p>
                  <p className="mt-px text-[11px] leading-snug text-white/25">
                    {t("DEPOSIT.DESCRIPTION")}
                  </p>
                </div>
                <ArrowUpIcon
                  className="shrink-0 text-white/15 transition-colors group-hover:text-white/30"
                  size={13}
                />
              </a>
            </div>

            <div className="h-1" />
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
