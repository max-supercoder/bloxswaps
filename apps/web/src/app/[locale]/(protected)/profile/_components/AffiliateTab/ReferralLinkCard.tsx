import type {
  AffiliateCodeRequestDto,
  AffiliateCodeResponseDto,
} from "@bloxswaps/dto";
import { cn, Separator } from "@heroui/react";
import {
  CheckIcon,
  CopyIcon,
  LockIcon,
  PencilSimpleIcon,
  WarningCircleIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import {
  AFFILIATE_CODE_MAX_LENGTH,
  PANEL,
  PANEL_HEADING,
  PANEL_INSET,
} from "./constants";

function CodeLockedNotice() {
  const t = useTranslations("AFFILIATE.CODE_LOCKED_NOTICE");

  return (
    <div className={cn(PANEL_INSET, "flex items-start gap-4 p-5")}>
      <LockIcon
        className="mt-0.5 size-[18px] shrink-0 text-accent"
        weight="fill"
      />
      <div className="flex flex-col gap-2.5">
        <p className="font-medium text-foreground text-sm">{t("TITLE")}</p>
        <p className="text-muted/70 text-sm">{t("DESCRIPTION")}</p>
      </div>
    </div>
  );
}

function Guidelines() {
  const t = useTranslations("AFFILIATE.REFERRAL_LINK.GUIDELINES");

  return (
    <details className={cn(PANEL_INSET, "p-5")}>
      <summary className="cursor-pointer list-none font-medium text-foreground text-sm">
        {t("TITLE")}
      </summary>
      <ul className="mt-3 space-y-1.5 text-muted/70 text-sm">
        <li>{t("MAX_LENGTH")}</li>
        <li>{t("ALPHANUMERIC_ONLY")}</li>
        <li>{t("NO_SPECIAL_CHARS")}</li>
        <li className="pt-1 font-medium text-warning">
          {t("CANNOT_EDIT_WARNING")}
        </li>
      </ul>
    </details>
  );
}

export default function ReferralLinkCard({
  code,
  hasExistingCode,
  hasUnsavedChanges,
  isCopied,
  isEditing,
  isSaveable,
  isUpdating,
  linkPrefix,
  onCancelEdit,
  onCodeChange,
  onCopy,
  onSave,
  onStartEdit,
  validationError,
}: {
  code: AffiliateCodeResponseDto["code"];
  hasExistingCode: boolean;
  hasUnsavedChanges: boolean;
  isCopied: boolean;
  isEditing: boolean;
  isSaveable: boolean;
  isUpdating: boolean;
  linkPrefix: string;
  onCancelEdit: () => void;
  onCodeChange: (code: AffiliateCodeRequestDto["code"]) => void;
  onCopy: () => void;
  onSave: () => void;
  onStartEdit: () => void;
  validationError: string | null;
}) {
  const t = useTranslations("AFFILIATE");

  const description = hasExistingCode
    ? t("REFERRAL_LINK.INPUT.DESCRIPTION_LOCKED")
    : isEditing
      ? t("REFERRAL_LINK.INPUT.DESCRIPTION_EDITING")
      : t("REFERRAL_LINK.INPUT.DESCRIPTION_CREATE");

  return (
    <div className={cn(PANEL, "flex flex-col gap-5")}>
      <div className="flex items-center justify-between gap-3">
        <h3 className={PANEL_HEADING}>
          {hasExistingCode
            ? t("REFERRAL_LINK.TITLE_EXISTING")
            : t("REFERRAL_LINK.TITLE_CREATE")}
        </h3>
        {hasUnsavedChanges ? (
          <span className="flex shrink-0 items-center gap-1.5 text-accent text-xs">
            <WarningCircleIcon className="size-3.5" />
            {t("REFERRAL_LINK.STATUS.UNSAVED_CHANGES")}
          </span>
        ) : null}
      </div>

      {hasExistingCode ? <CodeLockedNotice /> : <Guidelines />}

      <div
        className={cn(
          PANEL_INSET,
          "flex h-[53px] items-center gap-3 border border-white/10 bg-black/45 ps-4 pe-3 transition-colors sm:gap-5 sm:ps-5",
          isEditing && "border-accent/40",
          isEditing && validationError && "border-danger/60",
        )}
      >
        <span
          dir="ltr"
          className="hidden shrink-0 text-muted/45 text-sm sm:inline"
        >
          {linkPrefix}
        </span>
        <Separator
          className="hidden self-stretch bg-linear-to-b from-white to-white/50 mix-blend-overlay sm:block"
          orientation="vertical"
        />
        <input
          aria-label={t("REFERRAL_LINK.INPUT.ARIA_LABEL")}
          dir="ltr"
          className="min-w-0 flex-1 bg-transparent font-medium text-foreground text-sm outline-none placeholder:text-muted/45 read-only:text-muted/75"
          maxLength={AFFILIATE_CODE_MAX_LENGTH}
          placeholder={t("REFERRAL_LINK.INPUT.PLACEHOLDER")}
          readOnly={hasExistingCode || !isEditing}
          spellCheck={false}
          type="text"
          value={code}
          onChange={(event) => onCodeChange(event.target.value)}
        />

        <div className="flex shrink-0 items-center gap-1">
          <button
            aria-label={
              isCopied
                ? t("REFERRAL_LINK.COPY.COPIED_ARIA")
                : t("REFERRAL_LINK.COPY.COPY_ARIA")
            }
            className={cn(
              "flex size-8 items-center justify-center rounded-lg text-muted/70 transition-colors hover:bg-white/5 hover:text-foreground",
              !hasExistingCode && "cursor-not-allowed opacity-50",
            )}
            disabled={!hasExistingCode}
            title={
              isCopied
                ? t("REFERRAL_LINK.COPY.COPIED_TOOLTIP")
                : t("REFERRAL_LINK.COPY.TOOLTIP")
            }
            type="button"
            onClick={onCopy}
          >
            {isCopied ? (
              <CheckIcon className="size-[21px] text-success" />
            ) : (
              <CopyIcon className="size-[21px]" weight="fill" />
            )}
          </button>

          {hasExistingCode ? null : (
            <button
              aria-label={
                isEditing
                  ? t("REFERRAL_LINK.EDIT.SAVE_CANCEL_ARIA")
                  : t("REFERRAL_LINK.EDIT.CREATE_ARIA")
              }
              className={cn(
                "flex size-8 items-center justify-center rounded-lg text-muted/70 transition-colors hover:bg-white/5 hover:text-foreground",
                isEditing && "text-danger",
                isSaveable && "text-success",
                isUpdating && "cursor-not-allowed opacity-50",
              )}
              disabled={isUpdating}
              title={
                isEditing
                  ? isSaveable
                    ? t("REFERRAL_LINK.EDIT.SAVE_TOOLTIP")
                    : t("REFERRAL_LINK.EDIT.CANCEL_TOOLTIP")
                  : t("REFERRAL_LINK.EDIT.CREATE_TOOLTIP")
              }
              type="button"
              onClick={() => {
                if (!isEditing) return onStartEdit();
                if (isSaveable) return onSave();
                onCancelEdit();
              }}
            >
              {isEditing ? (
                isSaveable ? (
                  <CheckIcon className="size-[18px]" />
                ) : (
                  <XIcon className="size-[18px]" />
                )
              ) : (
                <PencilSimpleIcon className="size-[18px]" />
              )}
            </button>
          )}
        </div>
      </div>

      <div className="flex items-start justify-between gap-4 px-1.5 font-light text-xs">
        <p
          className={cn(
            validationError && isEditing ? "text-danger" : "text-muted/70",
          )}
        >
          {validationError && isEditing ? validationError : description}
        </p>
        <span dir="ltr" className="shrink-0 text-muted/70">
          {code.length}/{AFFILIATE_CODE_MAX_LENGTH}
        </span>
      </div>
    </div>
  );
}
