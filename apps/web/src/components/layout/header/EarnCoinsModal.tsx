"use client";

import { Modal, ModalContent } from "@heroui/react";
import {
  ArrowUpIcon,
  DiscordLogoIcon,
  GiftIcon,
  PackageIcon,
} from "@phosphor-icons/react";
import env from "@web/env.mjs";
import AnimatedImage from "@web/src/components/ui/common/AnimatedImage";
import { Link } from "@web/src/i18n/navigation";
import { useTranslations } from "next-intl";

interface EarnCoinsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function EarnCoinsModal({
  isOpen,
  onClose,
}: EarnCoinsModalProps) {
  const t = useTranslations("EARN_COINS_MODAL");

  return (
    <Modal
      backdrop="opaque"
      classNames={{
        base: "bg-transparent max-w-[360px] mx-auto",
        backdrop: "bg-black/60 backdrop-blur-sm",
        closeButton: "hidden",
      }}
      isOpen={isOpen}
      placement="center"
      onClose={onClose}
    >
      <ModalContent className="bg-[#0c0f18] border border-white/8 rounded-xl overflow-hidden p-0! shadow-none!">
        {/* Header */}
        <div className="px-5 pt-5 pb-3">
          <p className="text-white/90 text-sm font-semibold">{t("TITLE")}</p>
          <p className="text-white/30 text-xs mt-0.5">{t("SUBTITLE")}</p>
        </div>

        <div className="w-full h-px bg-white/5" />

        {/* Clean row-based list */}
        <div className="px-3 py-2">
          {/* Discord */}
          <a
            className="flex items-center gap-3 px-2 py-2.5 rounded-lg hover:bg-white/4 transition-colors group cursor-pointer"
            href={env.NEXT_PUBLIC_SITE_DISCORD}
            rel="noopener noreferrer"
            target="_blank"
          >
            <div className="shrink-0 w-8 h-8 rounded-lg bg-[#5865F2]/10 flex items-center justify-center">
              <DiscordLogoIcon
                className="text-[#5865F2]"
                size={16}
                weight="fill"
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white/80 text-xs font-medium">
                {t("DISCORD.TITLE")}
              </p>
              <p className="text-white/25 text-[11px] leading-snug mt-px">
                {t("DISCORD.DESCRIPTION")}
              </p>
            </div>
            <ArrowUpIcon
              className="shrink-0 text-white/15 group-hover:text-white/30 transition-colors"
              size={13}
            />
          </a>

          <div className="mx-2 h-px bg-white/4" />

          {/* Affiliate */}
          <Link
            className="flex items-start gap-3 px-2 py-2.5 rounded-lg hover:bg-white/4 transition-colors group cursor-pointer"
            href={{ pathname: "/profile", query: { tab: "affiliate" } }}
          >
            <div className="shrink-0 w-8 h-8 rounded-lg bg-yellow-500/8 flex items-center justify-center mt-px">
              <GiftIcon
                className="text-yellow-500/70"
                size={16}
                weight="fill"
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white/80 text-xs font-medium">
                {t("CREATOR.TITLE")}
              </p>
              <p className="text-white/25 text-[11px] leading-snug mt-px">
                {t("CREATOR.DESCRIPTION")}
              </p>
              {/* Milestones as compact inline chips */}
              <div className="flex flex-wrap gap-1 mt-1.5">
                {[
                  { amount: "100", reward: "5" },
                  { amount: "500", reward: "25" },
                  { amount: "1K", reward: "50" },
                ].map((m) => (
                  <span
                    key={m.amount}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/3 text-[10px] text-white/30"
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
              <p className="text-white/25 text-[11px] leading-snug mt-1.5">
                {t("CREATOR.CREATE_CODE")}
              </p>
            </div>
          </Link>

          <div className="mx-2 h-px bg-white/4" />

          {/* Deposit */}
          <a
            className="flex items-center gap-3 px-2 py-2.5 rounded-lg hover:bg-white/4 transition-colors group cursor-pointer"
            href={`https://youtu.be/${env.NEXT_PUBLIC_TUTORIAL_YOUTUBE_VIDEO_ID}`}
            rel="noopener noreferrer"
            target="_blank"
          >
            <div className="shrink-0 w-8 h-8 rounded-lg bg-white/4 flex items-center justify-center">
              <PackageIcon className="text-white/40" size={16} weight="fill" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white/80 text-xs font-medium">
                {t("DEPOSIT.TITLE")}
              </p>
              <p className="text-white/25 text-[11px] leading-snug mt-px">
                {t("DEPOSIT.DESCRIPTION")}
              </p>
            </div>
            <ArrowUpIcon
              className="shrink-0 text-white/15 group-hover:text-white/30 transition-colors"
              size={13}
            />
          </a>
        </div>

        <div className="h-1" />
      </ModalContent>
    </Modal>
  );
}
