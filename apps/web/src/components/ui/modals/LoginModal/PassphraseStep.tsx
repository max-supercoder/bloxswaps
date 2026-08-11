"use client";

import { Button, Spinner } from "@heroui/react";
import {
  ArrowSquareOutIcon,
  ArrowsClockwiseIcon,
  CopyIcon,
} from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { ImCheckmark } from "react-icons/im";
import { VerifyHint } from "./Hints";

const PASSPHRASE_SKELETON_KEYS = Array.from(
  { length: 12 },
  (_, index) => `passphrase-skeleton-${index + 1}`,
);

export default function PassphraseStep({
  hasCopied,
  isRefreshing,
  onCopy,
  onOpenProfile,
  onRefresh,
  passphrase,
}: {
  hasCopied: boolean;
  isRefreshing: boolean;
  onCopy: () => void;
  onOpenProfile: () => void;
  onRefresh: () => void;
  passphrase: string | null;
}) {
  const t = useTranslations("LOGIN_MODAL");
  const words = passphrase ? passphrase.split(" ") : [];

  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col gap-6"
      initial={{ opacity: 0, y: 10 }}
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm text-white/80">
          {t("VERIFICATION_INSTRUCTIONS")}
        </p>

        <div className="relative">
          <button
            className="flex cursor-pointer flex-wrap gap-2 rounded-md border border-border bg-white/5 p-4"
            tabIndex={0}
            type="button"
            onClick={onCopy}
            onKeyUp={() => false}
          >
            {words.length > 0 ? (
              // Keyed by the word alone: a passphrase is drawn without replacement from a 640-word
              // list, so it cannot repeat one, and the index is not allowed as a key here.
              words.map((word, index) => (
                <motion.span
                  key={`${word}-passphrase-word`}
                  animate={{ opacity: 1, scale: 1 }}
                  className="rounded-md border border-accent/20 bg-linear-to-r from-roblox/30 to-roblox/10 px-2.5 py-1 text-sm font-medium text-roblox shadow-sm"
                  initial={{ opacity: 0, scale: 0.8 }}
                  transition={{ delay: index * 0.05 }}
                >
                  {word}
                </motion.span>
              ))
            ) : (
              <div className="flex w-full flex-wrap gap-2">
                {PASSPHRASE_SKELETON_KEYS.map((key) => (
                  <div
                    key={key}
                    className="h-8 w-16 animate-pulse rounded-md bg-default"
                  />
                ))}
              </div>
            )}
          </button>

          <Button
            aria-label="Copy passphrase"
            className="absolute -right-2 -top-2 h-10 w-10 rounded-[12px] bg-roblox p-1.5 text-white shadow-md hover:bg-roblox/90"
            isIconOnly
            onPress={onCopy}
          >
            {hasCopied ? <ImCheckmark size={14} /> : <CopyIcon size={14} />}
          </Button>
        </div>

        <div className="flex justify-center">
          <Button
            className="h-10 gap-2 rounded-[12px] border border-border bg-transparent py-1 text-white/80 hover:bg-default"
            isPending={isRefreshing}
            size="sm"
            onPress={onRefresh}
          >
            {({ isPending }) => (
              <>
                {isPending ? (
                  <Spinner color="current" size="sm" />
                ) : (
                  <ArrowsClockwiseIcon size={14} />
                )}
                <span>{t("GET_NEW_PASSPHRASE")}</span>
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium text-white/80">{t("INSTRUCTIONS")}</p>
        <ol className="ml-1 list-inside list-decimal space-y-2 text-sm text-white/80">
          <li>{t("STEP_1")}</li>
          <li>{t("STEP_2")}</li>
          <li>{t("STEP_3")}</li>
          <li>{t("STEP_4")}</li>
        </ol>

        <Button
          className="mt-2 h-10 rounded-[12px] border border-border bg-transparent text-white/80 hover:bg-default"
          onPress={onOpenProfile}
        >
          <span>{t("OPEN_ROBLOX_PROFILE")}</span>
          <ArrowSquareOutIcon size={14} />
        </Button>

        <VerifyHint />
      </div>
    </motion.div>
  );
}
