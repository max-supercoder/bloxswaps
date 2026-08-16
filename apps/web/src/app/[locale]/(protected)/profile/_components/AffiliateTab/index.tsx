"use client";

import type {
  AffiliateCodeRequestDto,
  AffiliateCodeResponseDto,
} from "@bloxswaps/dto";
import { Button, toast } from "@heroui/react";
import ExchangeIcon from "@web/public/images/affiliate/icon-exchange.svg";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import {
  useAffiliateStats,
  useApplyAffiliateCode,
  useClaimAffiliate,
  useUpdateAffiliateCode,
} from "@web/src/hooks/user/useAffiliateQueries";
import { useAuthStore } from "@web/src/stores/auth";
import { Decimal } from "decimal.js";
import { motion } from "motion/react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import AppliedCodeCard from "./AppliedCodeCard";
import ConfirmCodeModal from "./ConfirmCodeModal";
import CtaBanner from "./CtaBanner";
import {
  AFFILIATE_CODE_MAX_LENGTH,
  COPY_FEEDBACK_MS,
  TILE_ICON,
} from "./constants";
import PerformanceCard from "./PerformanceCard";
import ReferralLinkCard from "./ReferralLinkCard";
import StatTile from "./StatTile";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
} as const;

const cardVariants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", duration: 0.5 },
  },
} as const;

export default function AffiliateTab({
  affiliateCode,
}: {
  affiliateCode: AffiliateCodeResponseDto["code"];
}) {
  const t = useTranslations("AFFILIATE");
  const locale = useLocale();
  const { data: stats } = useAffiliateStats();
  const { user } = useAuthStore();

  const { mutate: claim, isPending: isClaiming } = useClaimAffiliate();
  const { mutate: updateCode, isPending: isUpdating } =
    useUpdateAffiliateCode();
  const { mutate: applyCode, isPending: isApplying } = useApplyAffiliateCode();

  const [appliedCodeInput, setAppliedCodeInput] = useState(
    user?.appliedCode ?? "",
  );
  const [appliedCodeError, setAppliedCodeError] = useState<string | null>(null);

  const [isCopied, setIsCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [referralCode, setReferralCode] = useState(affiliateCode);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [showSaveConfirmation, setShowSaveConfirmation] = useState(false);
  const [codeCreated, setCodeCreated] = useState(false);

  const hasExistingCode = Boolean(affiliateCode.length > 0 || codeCreated);
  const linkPrefix = `bloxswaps.com${locale === "en" ? "" : `/${locale}`}/trade-mm2?ref=`;

  useEffect(() => {
    setAppliedCodeInput(user?.appliedCode ?? "");
    setAppliedCodeError(null);
  }, [user?.appliedCode]);

  useEffect(() => {
    if (!affiliateCode) return;

    setReferralCode(affiliateCode);
    setHasUnsavedChanges(false);
    setIsEditing(false);
  }, [affiliateCode]);

  const validateCode = (code: AffiliateCodeRequestDto["code"]) => {
    if (!code.trim()) return t("REFERRAL_LINK.VALIDATION.EMPTY_ERROR");
    if (code.length > AFFILIATE_CODE_MAX_LENGTH) {
      return t("REFERRAL_LINK.VALIDATION.LENGTH_ERROR");
    }
    if (!/^[a-zA-Z0-9]+$/.test(code)) {
      return t("REFERRAL_LINK.VALIDATION.INVALID_CHARS_ERROR");
    }
    return null;
  };

  const isSaveable =
    isEditing &&
    hasUnsavedChanges &&
    !validationError &&
    referralCode.trim().length > 0;

  const handleCopy = async () => {
    if (!hasExistingCode) return;

    try {
      await navigator.clipboard.writeText(
        `https://${linkPrefix}${referralCode}`,
      );
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), COPY_FEEDBACK_MS);
    } catch (error) {
      console.error("Failed to copy:", error);
    }
  };

  const handleStartEdit = () => {
    if (hasExistingCode) {
      toast.warning(t("TOASTS.CANNOT_EDIT.TITLE"), {
        description: t("TOASTS.CANNOT_EDIT.DESCRIPTION"),
      });
      return;
    }

    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setReferralCode(affiliateCode);
    setIsEditing(false);
    setHasUnsavedChanges(false);
    setValidationError(null);
  };

  const handleSave = () => {
    if (!isSaveable) return;

    const error = validateCode(referralCode);
    setValidationError(error);
    if (!error) setShowSaveConfirmation(true);
  };

  const confirmSave = () => {
    updateCode(referralCode, {
      onSuccess: (data) => {
        setHasUnsavedChanges(false);
        setIsEditing(false);
        setShowSaveConfirmation(false);
        setCodeCreated(true);
        if (data?.code) setReferralCode(data.code);

        toast.success(t("TOASTS.CREATE_SUCCESS.TITLE"), {
          description: t("TOASTS.CREATE_SUCCESS.DESCRIPTION"),
        });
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

  const handleCodeChange = (code: AffiliateCodeRequestDto["code"]) => {
    setReferralCode(code);
    setHasUnsavedChanges(code !== affiliateCode);
    setValidationError(validateCode(code));
  };

  const handleClaim = () => {
    claim(undefined, {
      onSuccess: () => {
        toast.success(t("TOASTS.CLAIM_SUCCESS.TITLE"), {
          description: t("TOASTS.CLAIM_SUCCESS.DESCRIPTION"),
        });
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
      onError: (error: unknown) => {
        toast.danger(t("TOASTS.APPLY_ERROR.TITLE"), {
          description:
            error instanceof Error
              ? error.message
              : t("TOASTS.APPLY_ERROR.DESCRIPTION"),
        });
      },
    });
  };

  const unclaimedProfit = stats?.totalUnclaimedProfit
    ? new Decimal(stats.totalUnclaimedProfit).toNumber()
    : 0;

  return (
    <motion.div
      animate="show"
      className="@container flex flex-col gap-5 will-change-[opacity]"
      initial="hidden"
      variants={containerVariants}
    >
      <motion.div className="will-change-transform" variants={cardVariants}>
        <AppliedCodeCard
          code={appliedCodeInput}
          error={appliedCodeError}
          hasAppliedCode={Boolean(user?.appliedCode)}
          isApplying={isApplying}
          onApply={handleApplyCode}
          onCodeChange={(code) => {
            setAppliedCodeInput(code);
            if (appliedCodeError) setAppliedCodeError(null);
          }}
        />
      </motion.div>

      {/* Column-driven, not viewport-driven: the profile page's padding ladder
          narrows this column as the viewport grows. */}
      <motion.div
        className="grid grid-cols-2 gap-4 @lg:gap-5 @5xl:grid-cols-3"
        variants={containerVariants}
      >
        <motion.div
          className="h-full will-change-transform"
          variants={cardVariants}
        >
          <StatTile
            hasTexture
            icon={
              <Image
                alt={t("A11Y.EXCHANGE_ICON")}
                className={TILE_ICON}
                src={ExchangeIcon}
              />
            }
            label={t("STATS.TOTAL_TRADES")}
            value={stats?.totalTrades ?? 0}
          />
        </motion.div>

        <motion.div
          className="h-full will-change-transform"
          variants={cardVariants}
        >
          <StatTile
            hasTexture
            decimals={2}
            icon={
              <CoinIcon
                alt={t("A11Y.COIN_ICON")}
                className={TILE_ICON}
                sizes="52px"
              />
            }
            label={t("STATS.TOTAL_PROFIT")}
            value={
              stats?.totalProfit ? new Decimal(stats.totalProfit).toNumber() : 0
            }
          />
        </motion.div>

        {/* Spans the row rather than leaving an orphan gap at two columns. */}
        <motion.div
          className="col-span-2 h-full will-change-transform @5xl:col-span-1"
          variants={cardVariants}
        >
          <StatTile
            hasTexture
            action={
              <Button
                className="h-10 rounded-[15px] bg-btn-grad px-5 font-semibold text-[17px] text-accent-foreground"
                isDisabled={unclaimedProfit <= 0 || isClaiming}
                isPending={isClaiming}
                onPress={handleClaim}
              >
                {t("STATS.CLAIM_BUTTON")}
              </Button>
            }
            decimals={2}
            icon={
              <CoinIcon
                alt={t("A11Y.COIN_ICON")}
                className={TILE_ICON}
                sizes="52px"
              />
            }
            label={t("STATS.UNCLAIMED_PROFIT")}
            value={unclaimedProfit}
          />
        </motion.div>
      </motion.div>

      <motion.div className="will-change-transform" variants={cardVariants}>
        <ReferralLinkCard
          code={referralCode}
          hasExistingCode={hasExistingCode}
          hasUnsavedChanges={hasUnsavedChanges}
          isCopied={isCopied}
          isEditing={isEditing}
          isSaveable={isSaveable}
          isUpdating={isUpdating}
          linkPrefix={linkPrefix}
          validationError={validationError}
          onCancelEdit={handleCancelEdit}
          onCodeChange={handleCodeChange}
          onCopy={() => void handleCopy()}
          onSave={handleSave}
          onStartEdit={handleStartEdit}
        />
      </motion.div>

      <motion.div className="will-change-transform" variants={cardVariants}>
        <PerformanceCard />
      </motion.div>

      <motion.div className="will-change-transform" variants={cardVariants}>
        <CtaBanner />
      </motion.div>

      <ConfirmCodeModal
        code={referralCode}
        isOpen={showSaveConfirmation}
        isPending={isUpdating}
        linkPrefix={linkPrefix}
        onConfirm={confirmSave}
        onOpenChange={setShowSaveConfirmation}
      />
    </motion.div>
  );
}
