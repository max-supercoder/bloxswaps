"use client";

import { Button, Card, cn, Modal, toast } from "@heroui/react";
import {
  ArrowRightIcon,
  CheckIcon,
  CopyIcon,
  LinkSimpleIcon,
  LockIcon,
  PencilSimpleIcon,
  WarningCircleIcon,
  WarningIcon,
  XIcon,
} from "@phosphor-icons/react";
import AnimatedNumber from "@web/src/components/ui/common/AnimatedNumber";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import {
  useAffiliateStats,
  useApplyAffiliateCode,
  useClaimAffiliate,
  useUpdateAffiliateCode,
} from "@web/src/hooks/user/useAffiliateQueries";
import { useUserBalance } from "@web/src/hooks/user/useUserBalance";
import { useAuthStore } from "@web/src/stores/auth";
import { Decimal } from "decimal.js";
import { motion } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
} as const;

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", duration: 0.5 },
  },
} as const;

function StatCard({
  children,
  label,
}: {
  children: React.ReactNode;
  label: string;
}) {
  return (
    <Card className="rounded-xl border-t border-white/5 bg-surface-secondary/40 p-5 backdrop-blur-sm">
      <div className="flex flex-col">
        <p className="text-xs font-medium text-foreground/60">{label}</p>
        {children}
      </div>
    </Card>
  );
}

export default function AffiliateTab({
  affiliateCode,
}: {
  affiliateCode: string;
}) {
  const t = useTranslations("AFFILIATE");
  const locale = useLocale();
  const { data: stats } = useAffiliateStats();
  const { updateUserBalance } = useUserBalance();
  const { user } = useAuthStore();

  const { mutate: claim, isPending: isClaiming } = useClaimAffiliate();
  const { mutate: updateCode, isPending: isUpdating } =
    useUpdateAffiliateCode();
  const { mutate: applyCode, isPending: isApplying } = useApplyAffiliateCode();
  const [appliedCodeInput, setAppliedCodeInput] = useState("");
  const [appliedCodeError, setAppliedCodeError] = useState<string | null>(null);
  const hasAppliedCode = Boolean(user?.appliedCode);

  const [isCopied, setIsCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [referralCode, setReferralCode] = useState(affiliateCode);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [showSaveConfirmation, setShowSaveConfirmation] = useState(false);
  const [codeCreated, setCodeCreated] = useState(false);

  const hasExistingCode = Boolean(affiliateCode.length > 0 || codeCreated);

  useEffect(() => {
    if (!affiliateCode) return;

    setReferralCode(affiliateCode);
    setHasUnsavedChanges(false);
    setIsEditing(false);
  }, [affiliateCode]);

  const validateCode = (code: string): string | null => {
    if (!code.trim()) return t("REFERRAL_LINK.VALIDATION.EMPTY_ERROR");
    if (code.length > 25) return t("REFERRAL_LINK.VALIDATION.LENGTH_ERROR");
    if (!/^[a-zA-Z0-9]+$/.test(code)) {
      return t("REFERRAL_LINK.VALIDATION.INVALID_CHARS_ERROR");
    }
    return null;
  };

  const isCodeValid = useMemo(
    () => !validationError && referralCode.trim().length > 0,
    [referralCode, validationError],
  );
  const canSave = useMemo(
    () => isEditing && hasUnsavedChanges && isCodeValid,
    [hasUnsavedChanges, isCodeValid, isEditing],
  );

  const inputDescription = hasExistingCode
    ? t("REFERRAL_LINK.INPUT.DESCRIPTION_LOCKED")
    : isEditing
      ? t("REFERRAL_LINK.INPUT.DESCRIPTION_EDITING")
      : t("REFERRAL_LINK.INPUT.DESCRIPTION_CREATE");

  const handleCopy = async () => {
    const fullUrl = `bloxswaps.com${locale === "en" ? "" : `/${locale}`}/trade-mm2?ref=${
      referralCode || t("REFERRAL_LINK.INPUT.PLACEHOLDER")
    }`;

    try {
      await navigator.clipboard.writeText(fullUrl);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch (error) {
      console.error("Failed to copy:", error);
    }
  };

  const handleEdit = () => {
    if (hasExistingCode) {
      toast.warning(t("TOASTS.CANNOT_EDIT.TITLE"), {
        description: t("TOASTS.CANNOT_EDIT.DESCRIPTION"),
      });
      return;
    }

    setIsEditing((current) => !current);
  };

  const handleSave = () => {
    if (!canSave) return;

    const error = validateCode(referralCode);
    setValidationError(error);
    if (!error) {
      setShowSaveConfirmation(true);
    }
  };

  const confirmSave = () => {
    updateCode(referralCode, {
      onSuccess: async (data) => {
        setHasUnsavedChanges(false);
        setIsEditing(false);
        setShowSaveConfirmation(false);
        setCodeCreated(true);
        if (data?.code) {
          setReferralCode(data.code);
        }

        toast.success(t("TOASTS.CREATE_SUCCESS.TITLE"), {
          description: t("TOASTS.CREATE_SUCCESS.DESCRIPTION"),
        });

        try {
          await updateUserBalance();
        } catch (error) {
          console.error("Failed to update balance after code creation:", error);
        }
      },
      onError: (error: unknown) => {
        setShowSaveConfirmation(false);
        toast.danger(t("TOASTS.CREATE_ERROR.TITLE"), {
          description:
            error instanceof Error
              ? error.message
              : t("TOASTS.CREATE_ERROR.DESCRIPTION"),
        });
      },
    });
  };

  const handleCodeChange = (value: string) => {
    setReferralCode(value);
    setHasUnsavedChanges(value !== affiliateCode);
    setValidationError(validateCode(value));
  };

  const handleClaim = () => {
    claim(undefined, {
      onSuccess: async () => {
        toast.success(t("TOASTS.CLAIM_SUCCESS.TITLE"), {
          description: t("TOASTS.CLAIM_SUCCESS.DESCRIPTION"),
        });

        try {
          await updateUserBalance();
        } catch (error) {
          console.error("Failed to update balance after claim:", error);
        }
      },
      onError: (error: unknown) => {
        toast.danger(t("TOASTS.CLAIM_ERROR.TITLE"), {
          description:
            error instanceof Error
              ? error.message
              : t("TOASTS.CLAIM_ERROR.DESCRIPTION"),
        });
      },
    });
  };

  const unclaimedProfit = stats?.totalUnclaimedProfit
    ? new Decimal(stats.totalUnclaimedProfit).toNumber()
    : 0;

  const handleApplyCode = () => {
    const trimmed = appliedCodeInput.trim();
    const error = validateCode(trimmed);
    if (error) {
      setAppliedCodeError(error);
      return;
    }
    setAppliedCodeError(null);
    applyCode(trimmed, {
      onSuccess: () => {
        setAppliedCodeInput("");
        toast.success(t("TOASTS.APPLY_SUCCESS.TITLE"), {
          description: t("TOASTS.APPLY_SUCCESS.DESCRIPTION"),
        });
      },
      onError: (err: unknown) => {
        toast.danger(t("TOASTS.APPLY_ERROR.TITLE"), {
          description:
            err instanceof Error
              ? err.message
              : t("TOASTS.APPLY_ERROR.DESCRIPTION"),
        });
      },
    });
  };

  const handleAppliedCodeChange = (value: string) => {
    setAppliedCodeInput(value);
    if (appliedCodeError) setAppliedCodeError(null);
  };

  return (
    <motion.div
      animate="show"
      className="flex flex-col gap-4 will-change-[opacity]"
      initial="hidden"
      variants={containerVariants}
    >
      <motion.div className="will-change-transform" variants={cardVariants}>
        <Card className="rounded-xl border-t border-white/5 bg-surface-secondary/40 p-4 backdrop-blur-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-accent/20 bg-accent/10">
              {hasAppliedCode ? (
                <LinkSimpleIcon className="h-4 w-4 text-accent" />
              ) : (
                <PencilSimpleIcon className="h-4 w-4 text-accent" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-foreground/60">
                {t("APPLIED_CODE.TITLE")}
              </p>
              {hasAppliedCode ? (
                <>
                  <div className="mt-0.5 flex items-center gap-2">
                    <p className="truncate font-mono font-medium text-foreground">
                      {user?.appliedCode}
                    </p>
                    <LockIcon className="h-3.5 w-3.5 shrink-0 text-foreground/40" />
                  </div>
                  <p className="mt-1 text-xs text-foreground/50">
                    {t("APPLIED_CODE.DESCRIPTION_LOCKED")}
                  </p>
                </>
              ) : (
                <>
                  <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                    <div
                      className={cn(
                        "flex h-10 min-w-0 flex-1 items-center overflow-hidden rounded-lg border bg-dark/80 transition-colors",
                        appliedCodeError
                          ? "border-danger/50"
                          : "border-border focus-within:border-accent/60",
                      )}
                    >
                      <input
                        aria-label={t("APPLIED_CODE.TITLE")}
                        autoComplete="off"
                        className="min-w-0 flex-1 bg-transparent px-3 py-2 font-mono text-sm text-foreground/90 outline-none placeholder:text-foreground/40"
                        disabled={isApplying}
                        maxLength={25}
                        pattern="[a-zA-Z0-9]+"
                        placeholder={t("APPLIED_CODE.PLACEHOLDER")}
                        spellCheck={false}
                        type="text"
                        value={appliedCodeInput}
                        onChange={(event) =>
                          handleAppliedCodeChange(event.target.value)
                        }
                        onKeyDown={(event) => {
                          if (event.key === "Enter" && !isApplying) {
                            event.preventDefault();
                            handleApplyCode();
                          }
                        }}
                      />
                    </div>
                    <Button
                      className="h-10 shrink-0 gap-1.5 bg-accent px-4 text-sm font-medium text-accent-foreground hover:bg-accent/80"
                      isDisabled={!appliedCodeInput.trim() || isApplying}
                      isPending={isApplying}
                      size="sm"
                      onPress={handleApplyCode}
                    >
                      <span>{t("APPLIED_CODE.APPLY_BUTTON")}</span>
                      <ArrowRightIcon className="h-4 w-4" />
                    </Button>
                  </div>
                  <p
                    className={cn(
                      "mt-1.5 text-xs",
                      appliedCodeError ? "text-danger" : "text-foreground/50",
                    )}
                  >
                    {appliedCodeError ?? t("APPLIED_CODE.DESCRIPTION_EMPTY")}
                  </p>
                </>
              )}
            </div>
          </div>
        </Card>
      </motion.div>

      <motion.div
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
        variants={containerVariants}
      >
        <motion.div className="will-change-transform" variants={cardVariants}>
          <StatCard label={t("STATS.TOTAL_TRADES")}>
            <AnimatedNumber
              className="mt-1 text-2xl font-bold text-foreground"
              decimals={0}
              duration={1.2}
              prefix=""
              value={
                stats?.totalTrades
                  ? new Decimal(stats.totalTrades).toNumber()
                  : 0
              }
            />
          </StatCard>
        </motion.div>

        <motion.div className="will-change-transform" variants={cardVariants}>
          <StatCard label={t("STATS.TOTAL_PROFIT")}>
            <AnimatedNumber
              className="mt-1 text-2xl font-bold text-foreground"
              decimals={2}
              duration={1.2}
              prefix={<CoinIcon className="me-1 inline h-5 w-5 text-accent" />}
              value={
                stats?.totalProfit
                  ? new Decimal(stats.totalProfit).toNumber()
                  : 0
              }
            />
          </StatCard>
        </motion.div>

        <motion.div className="will-change-transform" variants={cardVariants}>
          <Card className="relative rounded-xl border-t border-white/5 bg-surface-secondary/40 p-5 backdrop-blur-sm">
            <div className="flex flex-col">
              <p className="text-xs font-medium text-foreground/60">
                {t("STATS.UNCLAIMED_PROFIT")}
              </p>
              <div className="mt-1 flex items-center gap-2">
                <div className="w-[140px]">
                  <AnimatedNumber
                    className="flex items-center text-2xl font-bold text-foreground"
                    decimals={2}
                    duration={1.2}
                    prefix={
                      <CoinIcon className="me-1 inline h-5 w-5 text-accent" />
                    }
                    value={unclaimedProfit}
                  />
                </div>
              </div>
              <Button
                className="absolute bottom-2 end-2 h-6 w-24 bg-accent px-3 text-xs font-medium text-accent-foreground hover:bg-accent/80"
                isDisabled={unclaimedProfit <= 0 || isClaiming}
                isPending={isClaiming}
                size="sm"
                onPress={handleClaim}
              >
                {t("STATS.CLAIM_BUTTON")}
              </Button>
            </div>
          </Card>
        </motion.div>
      </motion.div>

      <motion.div className="will-change-transform" variants={cardVariants}>
        <Card className="rounded-xl border-t border-white/5 bg-surface-secondary/40 p-3 sm:p-5 backdrop-blur-sm">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-medium text-foreground">
                {hasExistingCode
                  ? t("REFERRAL_LINK.TITLE_EXISTING")
                  : t("REFERRAL_LINK.TITLE_CREATE")}
              </h2>
              {hasUnsavedChanges ? (
                <div className="flex items-center gap-1 text-xs text-accent">
                  <WarningCircleIcon className="h-3 w-3" />
                  <span>{t("REFERRAL_LINK.STATUS.UNSAVED_CHANGES")}</span>
                </div>
              ) : null}
            </div>

            <details className="rounded-lg border border-border bg-white/5 p-3">
              <summary className="cursor-pointer list-none text-sm font-medium text-foreground">
                {t("REFERRAL_LINK.GUIDELINES.TITLE")}
              </summary>
              <ul className="mt-3 space-y-1.5 text-xs text-foreground/80">
                <li>{t("REFERRAL_LINK.GUIDELINES.MAX_LENGTH")}</li>
                <li>{t("REFERRAL_LINK.GUIDELINES.ALPHANUMERIC_ONLY")}</li>
                <li>{t("REFERRAL_LINK.GUIDELINES.NO_SPECIAL_CHARS")}</li>
                {!hasExistingCode ? (
                  <li className="pt-1 font-medium text-warning">
                    {t("REFERRAL_LINK.GUIDELINES.CANNOT_EDIT_WARNING")}
                  </li>
                ) : null}
              </ul>
            </details>

            {hasExistingCode ? (
              <div className="rounded-lg border border-border bg-white/5 p-3">
                <div className="flex items-start gap-2">
                  <LockIcon className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                  <div className="text-sm">
                    <p className="mb-1 font-medium text-foreground">
                      {t("CODE_LOCKED_NOTICE.TITLE")}
                    </p>
                    <p className="text-xs leading-relaxed text-foreground/80">
                      {t("CODE_LOCKED_NOTICE.DESCRIPTION")}
                    </p>
                  </div>
                </div>
              </div>
            ) : null}

            <div className="space-y-2">
              <div
                className={cn(
                  "flex min-h-12 items-center overflow-hidden rounded-xl border bg-dark/80 shadow-xl backdrop-blur-xl transition-colors",
                  validationError && isEditing
                    ? "border-accent/40"
                    : isCodeValid && isEditing
                      ? "border-green-500/40"
                      : isEditing
                        ? "border-accent/40"
                        : "border-border",
                )}
              >
                <span className="border-e border-border px-2 py-2 text-xs font-mono text-foreground/40 sm:px-3 sm:text-sm">
                  bloxswaps.com{locale === "en" ? "" : `/${locale}`}
                  /trade-mm2?ref=
                </span>
                <input
                  aria-label={t("REFERRAL_LINK.INPUT.ARIA_LABEL")}
                  className="min-w-0 flex-1 bg-transparent px-3 py-3 font-mono text-xs text-foreground/90 outline-none placeholder:text-foreground/40 sm:text-sm"
                  maxLength={25}
                  pattern="[a-zA-Z0-9]+"
                  placeholder={t("REFERRAL_LINK.INPUT.PLACEHOLDER")}
                  readOnly={hasExistingCode || !isEditing}
                  spellCheck={false}
                  type="text"
                  value={referralCode}
                  onChange={(event) => handleCodeChange(event.target.value)}
                />
                <div className="flex items-center gap-1 px-2">
                  <button
                    aria-label={
                      isCopied
                        ? t("REFERRAL_LINK.COPY.COPIED_ARIA")
                        : t("REFERRAL_LINK.COPY.COPY_ARIA")
                    }
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-dark/80 text-foreground/60 transition-colors hover:bg-accent/10 hover:text-accent"
                    title={
                      isCopied
                        ? t("REFERRAL_LINK.COPY.COPIED_TOOLTIP")
                        : t("REFERRAL_LINK.COPY.TOOLTIP")
                    }
                    type="button"
                    onClick={() => {
                      void handleCopy();
                    }}
                  >
                    {isCopied ? (
                      <CheckIcon className="h-4 w-4 text-success" />
                    ) : (
                      <CopyIcon className="h-4 w-4" />
                    )}
                  </button>

                  {!hasExistingCode ? (
                    <button
                      aria-label={
                        isEditing
                          ? t("REFERRAL_LINK.EDIT.SAVE_CANCEL_ARIA")
                          : t("REFERRAL_LINK.EDIT.CREATE_ARIA")
                      }
                      className={cn(
                        "flex h-7 w-7 items-center justify-center rounded-lg bg-dark/80 transition-colors",
                        canSave
                          ? "text-success hover:bg-accent/20"
                          : isEditing
                            ? "text-danger hover:bg-white/5"
                            : "text-foreground/60 hover:bg-accent/10 hover:text-accent",
                        isUpdating && "cursor-not-allowed opacity-50",
                      )}
                      disabled={isUpdating}
                      title={
                        isEditing
                          ? canSave
                            ? t("REFERRAL_LINK.EDIT.SAVE_TOOLTIP")
                            : t("REFERRAL_LINK.EDIT.CANCEL_TOOLTIP")
                          : t("REFERRAL_LINK.EDIT.CREATE_TOOLTIP")
                      }
                      type="button"
                      onClick={() => {
                        if (!isEditing) {
                          handleEdit();
                          return;
                        }

                        if (canSave) {
                          handleSave();
                          return;
                        }

                        setIsEditing(false);
                        setHasUnsavedChanges(false);
                        setValidationError(null);
                      }}
                    >
                      {isEditing ? (
                        canSave ? (
                          <CheckIcon className="h-4 w-4" />
                        ) : (
                          <XIcon className="h-4 w-4" />
                        )
                      ) : (
                        <PencilSimpleIcon className="h-4 w-4" />
                      )}
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="flex items-start justify-between gap-3">
                <p
                  className={cn(
                    "text-xs",
                    validationError && isEditing
                      ? "text-accent"
                      : "text-foreground/60",
                  )}
                >
                  {validationError && isEditing
                    ? validationError
                    : inputDescription}
                </p>
                <span className="shrink-0 text-xs text-foreground/40">
                  {referralCode.length}/25
                </span>
              </div>
            </div>
          </div>
        </Card>
      </motion.div>

      <Modal>
        <Modal.Backdrop
          isOpen={showSaveConfirmation}
          variant="blur"
          onOpenChange={(isOpen) => {
            if (!isOpen) {
              setShowSaveConfirmation(false);
            }
          }}
        >
          <Modal.Container className="max-w-md" placement="center" size="sm">
            <Modal.Dialog className="bg-gradient-to-bl from-black to-dark">
              <Modal.CloseTrigger />
              <Modal.Header className="flex-row items-start gap-3 pr-10">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-accent/30 bg-linear-to-br from-accent/20 to-accent/30">
                  <LockIcon className="h-5 w-5 text-accent" />
                </div>
                <div className="min-w-0 flex-1">
                  <Modal.Heading className="text-lg font-semibold text-foreground">
                    {t("CONFIRMATION_MODAL.TITLE")}
                  </Modal.Heading>
                  <p className="text-sm font-normal text-foreground/60">
                    {t("CONFIRMATION_MODAL.SUBTITLE")}
                  </p>
                </div>
              </Modal.Header>
              <Modal.Body className="space-y-4">
                <div className="rounded-lg border border-border bg-white/5 p-4">
                  <div className="mb-3 flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full border border-accent/30 bg-accent/20">
                      <LinkSimpleIcon className="h-4 w-4 text-accent" />
                    </div>
                    <div>
                      <h4 className="font-medium text-foreground">
                        {t("CONFIRMATION_MODAL.REFERRAL_CODE_SECTION")}
                      </h4>
                      <p className="text-sm text-foreground/80">
                        bloxswaps.com/r/
                        <span className="font-mono text-foreground">
                          {referralCode}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-border bg-white/5 p-4">
                  <h4 className="mb-2 flex items-center gap-2 font-medium text-foreground">
                    <WarningIcon className="h-4 w-4 text-accent" />
                    {t("CONFIRMATION_MODAL.NOTICE_SECTION")}
                  </h4>
                  <p className="text-sm leading-relaxed text-foreground/80">
                    {t("CONFIRMATION_MODAL.NOTICE_TEXT")}
                  </p>
                </div>
              </Modal.Body>
              <Modal.Footer>
                <Button
                  className="border-border text-foreground/80 hover:bg-white/5"
                  variant="secondary"
                  onPress={() => setShowSaveConfirmation(false)}
                >
                  {t("CONFIRMATION_MODAL.CANCEL_BUTTON")}
                </Button>
                <Button
                  className="bg-linear-to-r from-accent to-accent/80 text-accent-foreground hover:from-accent/90 hover:to-accent/70"
                  isPending={isUpdating}
                  variant="primary"
                  onPress={confirmSave}
                >
                  {t("CONFIRMATION_MODAL.CREATE_BUTTON")}
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>
    </motion.div>
  );
}
