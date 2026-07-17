import { Button, Popover } from "@heroui/react";
import { WarningCircleIcon, XIcon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { formatPredictedCooldown } from "./cooldown";
import type { DecoratedLeg, PredictedCooldownSeconds } from "./types";

export function BotTradeCancelPopover({
  isDeposit,
  isPending,
  isDisabled,
  onConfirm,
  predictedCooldownSeconds,
  isPredictingCooldown,
}: {
  isDeposit: DecoratedLeg["isDeposit"];
  isPending: boolean;
  isDisabled: boolean;
  onConfirm: () => void;
  predictedCooldownSeconds: PredictedCooldownSeconds;
  isPredictingCooldown: boolean;
}) {
  const t = useTranslations();
  const [isOpen, setIsOpen] = useState(false);
  const namespace = isDeposit ? "CANCEL_DEPOSIT" : "CANCEL_LEG";
  const cooldownText = formatPredictedCooldown(
    predictedCooldownSeconds,
    isPredictingCooldown,
  );

  return (
    <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
      <Button
        aria-label={t(`PAGES.TRADE.JOIN_TRADE_LOBBY.${namespace}.TITLE`)}
        className="h-8 gap-1.5 rounded-lg border border-danger/20 bg-danger/5 px-3 text-[11px] font-semibold text-danger/90 transition-colors hover:bg-danger/10 disabled:opacity-40"
        isDisabled={isDisabled}
        isPending={isPending}
        variant="ghost"
      >
        <XIcon size={12} weight="bold" />
        {t("COMMON.CANCEL")}
      </Button>
      <Popover.Content className="w-[280px] overflow-hidden rounded-xl border border-white/[0.06] bg-overlay shadow-[0_24px_60px_-20px_rgba(0,0,0,0.7)]">
        <Popover.Dialog className="flex flex-col p-0">
          <div className="flex items-center gap-2 px-3.5 py-2.5">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-danger/15 text-danger">
              <WarningCircleIcon size={12} weight="fill" />
            </div>
            <p className="text-xs font-semibold text-foreground">
              {t(`PAGES.TRADE.JOIN_TRADE_LOBBY.${namespace}.TITLE`)}
            </p>
          </div>
          <div className="h-px bg-white/[0.05]" />
          <div className="flex flex-col gap-1.5 px-3.5 py-2.5">
            <p className="text-[11px] leading-snug text-foreground/55">
              {t(`PAGES.TRADE.JOIN_TRADE_LOBBY.${namespace}.DESCRIPTION`)}
            </p>
            {isDeposit && (
              <p className="text-[10px] leading-snug text-foreground/40">
                {t("PAGES.TRADE.CANCEL.CONFIRM_CANCELLATION.COOLDOWN_PREFIX")}{" "}
                <span className="font-semibold text-amber-300">
                  {cooldownText}
                </span>{" "}
                {t("PAGES.TRADE.CANCEL.CONFIRM_CANCELLATION.COOLDOWN_SUFFIX")}
              </p>
            )}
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
              className="h-7 rounded-lg bg-danger px-3 text-[11px] font-semibold text-white"
              isDisabled={isDisabled}
              isPending={isPending}
              variant="danger"
              onPress={() => {
                onConfirm();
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
