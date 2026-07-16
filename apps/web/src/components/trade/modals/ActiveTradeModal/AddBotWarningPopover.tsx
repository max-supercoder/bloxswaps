import type { BotTradeResponseDto } from "@bloxswaps/dto";
import { Button, Checkbox, cn, Label, Popover } from "@heroui/react";
import {
  ShieldWarningIcon,
  UserPlusIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import { usePreferencesStore } from "@web/src/stores/preferences";
import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";

export function AddBotWarningPopover({
  onConfirm,
  isDisabled,
  botName,
}: {
  onConfirm: () => void;
  isDisabled: boolean;
  botName?: BotTradeResponseDto["bot"]["name"];
}) {
  const t = useTranslations();
  const [isOpen, setIsOpen] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const hideAddBotWarning = usePreferencesStore((s) => s.hideAddBotWarning);
  const setHideAddBotWarning = usePreferencesStore(
    (s) => s.setHideAddBotWarning,
  );

  const handleConfirm = useCallback(() => {
    if (dontShowAgain) {
      setHideAddBotWarning(true);
    }
    setIsOpen(false);
    onConfirm();
  }, [dontShowAgain, onConfirm, setHideAddBotWarning]);

  const buttonClassName = cn(
    "h-8 rounded-lg px-3 text-[11px] font-semibold transition-colors",
    !isDisabled
      ? "bg-white/6 border border-white/8 text-white/70 hover:bg-white/10"
      : "bg-white/2 border border-white/6 text-white/20 cursor-not-allowed",
  );

  const addBotLabel = t("PAGES.TRADE.JOIN_TRADE_LOBBY.ADD_BOT");
  const buttonContent = (
    <span className="flex items-center gap-1.5">
      <UserPlusIcon size={14} />
      <span>{addBotLabel}</span>
    </span>
  );

  if (hideAddBotWarning) {
    return (
      <Button
        aria-label={addBotLabel}
        className={buttonClassName}
        isDisabled={isDisabled}
        onPress={onConfirm}
      >
        {buttonContent}
      </Button>
    );
  }

  return (
    <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
      <Button
        aria-label={addBotLabel}
        className={buttonClassName}
        isDisabled={isDisabled}
      >
        {buttonContent}
      </Button>
      <Popover.Content
        className="max-w-[300px] rounded-[14px] border border-white/8 bg-overlay px-4 py-3"
        placement="top"
      >
        <Popover.Dialog className="flex flex-col gap-2.5">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-amber-500/10 flex items-center justify-center shrink-0">
              <ShieldWarningIcon
                className="text-amber-500"
                size={16}
                weight="fill"
              />
            </div>
            <p className="text-white/90 text-sm font-semibold">
              {t("PAGES.TRADE.ADD_BOT_WARNING.TITLE")}
            </p>
          </div>

          <p className="text-white/40 text-xs leading-relaxed">
            {t("PAGES.TRADE.ADD_BOT_WARNING.DESCRIPTION")}
          </p>

          {botName && (
            <div className="rounded-lg border border-amber-500/15 bg-amber-500/5 p-2.5">
              <div className="flex items-center gap-1.5">
                <WarningCircleIcon
                  className="text-amber-500/70 shrink-0"
                  size={14}
                  weight="fill"
                />
                <p className="text-white/70 text-[11px] leading-snug">
                  {t("PAGES.TRADE.ADD_BOT_WARNING.VERIFY_BOT")}{" "}
                  <span className="text-amber-400 font-bold">{botName}</span>
                </p>
              </div>
            </div>
          )}

          <Checkbox
            isSelected={dontShowAgain}
            onChange={(isSelected) => {
              if (typeof isSelected === "boolean") {
                setDontShowAgain(isSelected);
              }
            }}
            className="m-0 flex w-full flex-row-reverse items-center justify-between gap-3 rounded-md px-1 py-0.5 transition-colors hover:bg-white/3"
          >
            <Checkbox.Control
              className={cn(
                "size-3.5 shrink-0 rounded border border-white/15 transition-colors",
                dontShowAgain
                  ? "border-transparent bg-linear-to-r from-[#D31027] to-accent"
                  : "bg-transparent",
              )}
            >
              <Checkbox.Indicator className="text-white" />
            </Checkbox.Control>
            <Checkbox.Content className="flex min-w-0 flex-1 items-center">
              <Label
                className={cn(
                  "text-[11px] transition-colors",
                  dontShowAgain ? "text-white/60" : "text-white/30",
                )}
              >
                {t("PAGES.TRADE.ADD_BOT_WARNING.NEVER_SHOW_AGAIN")}
              </Label>
            </Checkbox.Content>
          </Checkbox>

          <div className="flex justify-end gap-2 mt-0.5">
            <Button
              className="h-10 rounded-[12px] border border-white/8 bg-white/4 px-4 text-xs text-white/50"
              variant="ghost"
              onPress={() => setIsOpen(false)}
            >
              {t("COMMON.CANCEL")}
            </Button>
            <Button
              className="h-10 rounded-[12px] bg-btn-grad px-4 text-xs font-semibold text-white"
              variant="primary"
              onPress={handleConfirm}
            >
              {t("COMMON.CONFIRM")}
            </Button>
          </div>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
