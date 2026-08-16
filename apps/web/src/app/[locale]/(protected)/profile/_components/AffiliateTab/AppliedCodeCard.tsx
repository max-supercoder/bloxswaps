import type { AffiliateCodeRequestDto } from "@bloxswaps/dto";
import { Button, cn, InputGroup, TextField } from "@heroui/react";
import { CaretRightIcon } from "@phosphor-icons/react";
import LinkIcon from "@web/public/images/affiliate/icon-link.svg";
import Image from "next/image";
import { useTranslations } from "next-intl";
import {
  AFFILIATE_CODE_MAX_LENGTH,
  PANEL,
  PANEL_HEADING,
  PANEL_INSET,
} from "./constants";

export default function AppliedCodeCard({
  code,
  error,
  hasAppliedCode,
  isApplying,
  onApply,
  onCodeChange,
}: {
  code: AffiliateCodeRequestDto["code"];
  error: string | null;
  hasAppliedCode: boolean;
  isApplying: boolean;
  onApply: () => void;
  onCodeChange: (code: AffiliateCodeRequestDto["code"]) => void;
}) {
  const t = useTranslations("AFFILIATE");
  const canApply = code.trim().length > 0;

  return (
    <div className={PANEL}>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-custom-radial-start"
      />
      <div className="relative grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-5 sm:items-start sm:gap-x-7.5">
        <Image
          alt={t("A11Y.LINK_ICON")}
          className="size-10 shrink-0 sm:row-span-2 sm:size-13"
          src={LinkIcon}
        />
        <h3 className={PANEL_HEADING}>{t("APPLIED_CODE.TITLE")}</h3>

        <div className="col-span-2 flex min-w-0 flex-col gap-5 sm:col-span-1 sm:col-start-2">
          <div className="flex flex-col gap-3 sm:flex-row sm:gap-5">
            <TextField
              aria-label={t("APPLIED_CODE.TITLE")}
              className="min-w-0 flex-1"
              isDisabled={isApplying}
              isInvalid={Boolean(error)}
              value={code}
              onChange={onCodeChange}
            >
              <InputGroup
                className={cn(
                  PANEL_INSET,
                  "h-[53px] border bg-white/[0.02] shadow-none transition-colors",
                  error
                    ? "border-danger/60"
                    : "border-white/10 focus-within:border-white/30",
                )}
              >
                <InputGroup.Input
                  autoComplete="off"
                  className="h-full min-w-0 flex-1 bg-transparent px-5 font-medium text-foreground text-sm outline-none placeholder:text-muted/50"
                  maxLength={AFFILIATE_CODE_MAX_LENGTH}
                  placeholder={t("APPLIED_CODE.PLACEHOLDER")}
                  spellCheck={false}
                  type="text"
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && canApply && !isApplying) {
                      event.preventDefault();
                      onApply();
                    }
                  }}
                />
              </InputGroup>
            </TextField>
            <Button
              className="h-[53px] shrink-0 gap-2.5 rounded-2xl bg-white px-6 font-semibold text-[17px] text-accent hover:bg-white/90 sm:rounded-[20px]"
              isDisabled={!canApply || isApplying}
              isPending={isApplying}
              onPress={onApply}
            >
              {t("APPLIED_CODE.APPLY_BUTTON")}
              <CaretRightIcon className="size-4 rtl:rotate-180" weight="bold" />
            </Button>
          </div>

          <p className={cn("text-sm", error ? "text-danger" : "text-muted/70")}>
            {error ??
              (hasAppliedCode
                ? t("APPLIED_CODE.DESCRIPTION_APPLIED")
                : t("APPLIED_CODE.DESCRIPTION_EMPTY"))}
          </p>
        </div>
      </div>
    </div>
  );
}
