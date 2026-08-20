import { Button, Popover } from "@heroui/react";
import { WarningCircleIcon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { formatPredictedCooldown } from "./cooldown";
import type { PredictedCooldownSeconds } from "./types";

export function CancelTradePopover({
  onCancelTrade,
  isCancelTradeLoading,
  isDisabled,
  predictedCooldownSeconds,
  isPredictingCooldown,
}: {
  onCancelTrade: () => void;
  isCancelTradeLoading: boolean;
  isDisabled: boolean;
  predictedCooldownSeconds: PredictedCooldownSeconds;
  isPredictingCooldown: boolean;
}) {
  const t = useTranslations();
  const [isOpen, setIsOpen] = useState(false);
  const cooldownText = formatPredictedCooldown(
    predictedCooldownSeconds,
    isPredictingCooldown,
  );

  return (
    <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
      <Button
        className="h-10 rounded-[12px] border border-white/8 bg-white/4 px-4 text-xs font-semibold text-white/60 transition-colors hover:bg-white/6"
        isDisabled={isDisabled}
        isPending={isCancelTradeLoading}
        variant="ghost"
      >
        {t("COMMON.CANCEL_TRADE")}
      </Button>
      <Popover.Content className="w-[280px] overflow-hidden rounded-xl border border-white/[0.06] bg-overlay shadow-[0_24px_60px_-20px_rgba(0,0,0,0.7)]">
        <Popover.Dialog className="flex flex-col p-0">
          <div className="flex items-center gap-2 px-3.5 py-2.5">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-accent/15 text-accent">
              <WarningCircleIcon size={12} weight="fill" />
            </div>
            <p className="text-xs font-semibold text-foreground">
              {t("PAGES.TRADE.CANCEL.CONFIRM_CANCELLATION.TITLE")}
            </p>
          </div>
          <div className="h-px bg-white/[0.05]" />
          <div className="flex flex-col gap-1.5 px-3.5 py-2.5">
            <p className="text-[11px] leading-snug text-foreground/55">
              {t("PAGES.TRADE.CANCEL.CONFIRM_CANCELLATION.DESCRIPTION")}
            </p>
            <p className="text-[10px] leading-snug text-foreground/40">
              {t("PAGES.TRADE.CANCEL.CONFIRM_CANCELLATION.COOLDOWN_PREFIX")}{" "}
              <span className="font-semibold text-amber-300">
                {cooldownText}
              </span>{" "}
              {t("PAGES.TRADE.CANCEL.CONFIRM_CANCELLATION.COOLDOWN_SUFFIX")}
            </p>
          </div>
          <div className="h-px bg-white/[0.05]" />
          <div className="flex items-center justify-end gap-1 px-2.5 py-2">
            <Button
              className="h-7 rounded-lg bg-transparent px-2.5 text-[11px] text-foreground/55 hover:bg-white/[0.04] hover:text-foreground"
              variant="ghost"
              onPress={() => setIsOpen(false)}
            >
              {t("COMMON.CANCEL")}
            </Button>
            <Button
              className="h-7 rounded-lg bg-accent px-3 text-[11px] font-semibold text-white"
              isDisabled={isDisabled}
              isPending={isCancelTradeLoading}
              variant="primary"
              onPress={() => {
                onCancelTrade();
                setIsOpen(false);
              }}
            >
              {t("COMMON.CONFIRM")}
            </Button>
          </div>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
