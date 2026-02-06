"use client";

import {
  addToast,
  Button,
  Card,
  cn,
  Divider,
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Tooltip,
} from "@heroui/react";
import {
  CheckIcon,
  CopyIcon,
  InfoIcon,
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
  useClaimAffiliate,
  useUpdateAffiliateCode,
} from "@web/src/hooks/user/useAffiliateQueries";
import { useUserBalance } from "@web/src/hooks/user/useUserBalance";
import { Decimal } from "decimal.js";
import { AnimatePresence, motion } from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

const IconWrapper = motion.div;

const iconVariants = {
  initial: { opacity: 0, scale: 0.5 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.5 },
};

// Add these variants near the top with your other animations
const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      type: "spring",
      duration: 0.5,
    },
  },
};

// Add these new variants
const pageVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.15,
      delayChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      type: "spring",
      duration: 0.6,
    },
  },
};

// Typewriter effect component
const TypewriterText = ({ text, speed = 25 }: { text: string; speed?: number }) => {
  const [displayedText, setDisplayedText] = useState("");
  const [isComplete, setIsComplete] = useState(false);

  useEffect(() => {
    setDisplayedText("");
    setIsComplete(false);
    let i = 0;
    const timer = setInterval(() => {
      if (i < text.length) {
        setDisplayedText(text.slice(0, i + 1));
        i++;
      } else {
        setIsComplete(true);
        clearInterval(timer);
      }
    }, speed);

    return () => clearInterval(timer);
  }, [text, speed]);

  return (
    <span className="inline-block">
      {displayedText}
      {!isComplete && (
        <motion.span
          animate={{ opacity: [1, 0] }}
          className="inline-block w-0.5 bg-accent ml-0.5 align-baseline"
          style={{ height: "1em" }}
          transition={{ duration: 0.5, repeat: Infinity, repeatType: "reverse" }}
        />
      )}
    </span>
  );
};

export default function Client({ affiliateCode }: { affiliateCode: string }) {
  const { data: stats } = useAffiliateStats();
  const { updateUserBalance } = useUserBalance();
  const locale = useLocale();
  const t = useTranslations("AFFILIATE");

  const { mutate: claim, isPending: isClaiming } = useClaimAffiliate();
  const { mutate: updateCode, isPending: isUpdating } = useUpdateAffiliateCode();
  const [isCopied, setIsCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [referralCode, setReferralCode] = useState(affiliateCode);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [showSaveConfirmation, setShowSaveConfirmation] = useState(false);
  const [codeCreated, setCodeCreated] = useState(false);

  // Check if user already has an affiliate code (from server or just created)
  const hasExistingCode = Boolean(affiliateCode.length > 0 || codeCreated);

  useEffect(() => {
    // Initialize with the server-provided affiliate code
    if (affiliateCode) {
      setReferralCode(affiliateCode);
      setHasUnsavedChanges(false);
      setIsEditing(false);
    }
  }, [affiliateCode]);

  // Real-time validation function - matches backend AffiliateCodeRequestDto
  const validateCode = (code: string): string | null => {
    if (!code.trim()) {
      return t("REFERRAL_LINK.VALIDATION.EMPTY_ERROR");
    }
    if (code.length > 25) {
      return t("REFERRAL_LINK.VALIDATION.LENGTH_ERROR");
    }
    if (!/^[a-zA-Z0-9]+$/.test(code)) {
      return t("REFERRAL_LINK.VALIDATION.INVALID_CHARS_ERROR");
    }
    return null;
  };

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
    // Prevent editing if user already has a code
    if (hasExistingCode) {
      addToast({
        title: t("TOASTS.CANNOT_EDIT.TITLE"),
        description: t("TOASTS.CANNOT_EDIT.DESCRIPTION"),
        color: "warning",
      });
      return;
    }

    setIsEditing(!isEditing);
  };

  const handleSave = () => {
    if (canSave) {
      const error = validateCode(referralCode);
      if (!error) {
        setShowSaveConfirmation(true);
      }
    }
  };

  const confirmSave = () => {
    updateCode(referralCode, {
      onSuccess: (data) => {
        setHasUnsavedChanges(false);
        setIsEditing(false);
        setShowSaveConfirmation(false);
        setCodeCreated(true);
        // Update the referral code with the response data if available
        if (data?.code) {
          setReferralCode(data.code);
        }
        addToast({
          title: t("TOASTS.CREATE_SUCCESS.TITLE"),
          description: t("TOASTS.CREATE_SUCCESS.DESCRIPTION"),
          color: "success",
        });
      },
      onError: (error: unknown) => {
        setShowSaveConfirmation(false);
        addToast({
          title: t("TOASTS.CREATE_ERROR.TITLE"),
          description:
            error instanceof Error ? error.message : t("TOASTS.CREATE_ERROR.DESCRIPTION"),
          color: "danger",
        });
      },
    });
  };

  const handleCodeChange = (value: string) => {
    setReferralCode(value);
    setHasUnsavedChanges(value !== affiliateCode);
    const error = validateCode(value);
    setValidationError(error);
  };

  const handleClaim = () => {
    claim(undefined, {
      onSuccess: async () => {
        addToast({
          title: t("TOASTS.CLAIM_SUCCESS.TITLE"),
          description: t("TOASTS.CLAIM_SUCCESS.DESCRIPTION"),
          color: "success",
        });

        // Update user balance immediately after successful claim
        try {
          await updateUserBalance();
        } catch (error) {
          console.error("Failed to update balance after claim:", error);
        }
      },
      onError: (error: unknown) => {
        addToast({
          title: t("TOASTS.CLAIM_ERROR.TITLE"),
          description: error instanceof Error ? error.message : t("TOASTS.CLAIM_ERROR.DESCRIPTION"),
          color: "danger",
        });
      },
    });
  };

  const isCodeValid = useMemo(
    () => !validationError && referralCode?.trim().length > 0,
    [validationError, referralCode],
  );
  const canSave = useMemo(
    () => isEditing && hasUnsavedChanges && isCodeValid,
    [isEditing, hasUnsavedChanges, isCodeValid],
  );

  return (
    <div className="w-full min-h-screen mx-auto px-2 sm:px-4 py-8 bg-[radial-gradient(ellipse_at_top,var(--tw-gradient-stops))] from-[#EA384D]/20 via-[#0F121C] to-[#0F121C] flex items-center justify-center -mt-16 pt-20">
      <motion.div
        animate="show"
        className="p-2 sm:p-4 flex flex-col gap-3 w-full max-w-5xl h-full"
        initial="hidden"
        variants={pageVariants}
      >
        <motion.div className="text-center mb-2" variants={itemVariants}>
          <h1 className="text-2xl font-bold text-white">{t("PAGE.TITLE")}</h1>
          <p className="text-gray-400 text-sm mt-0.5">{t("PAGE.SUBTITLE")}</p>
        </motion.div>

        <motion.div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
          variants={containerVariants}
        >
          <motion.div variants={cardVariants}>
            <Card className="p-5 bg-[#1F2937]/40 backdrop-blur-sm rounded-xl border-t border-white/5">
              <div className="flex flex-col">
                <p className="text-gray-400 text-xs font-medium">{t("STATS.TOTAL_TRADES")}</p>
                <AnimatedNumber
                  className="text-2xl font-bold text-white mt-1"
                  decimals={0}
                  duration={1.2}
                  prefix=""
                  value={stats?.totalTrades ? new Decimal(stats.totalTrades).toNumber() : 0}
                />
              </div>
            </Card>
          </motion.div>

          <motion.div variants={cardVariants}>
            <Card className="p-5 bg-[#1F2937]/40 backdrop-blur-sm rounded-xl border-t border-white/5">
              <div className="flex flex-col">
                <p className="text-gray-400 text-xs font-medium">{t("STATS.TOTAL_PROFIT")}</p>
                <AnimatedNumber
                  className="text-2xl font-bold text-white mt-1"
                  decimals={2}
                  duration={1.2}
                  prefix={<CoinIcon className="h-5 w-5 text-[#EA384D] inline mr-1" />}
                  value={stats?.totalProfit ? new Decimal(stats.totalProfit).toNumber() : 0}
                />
              </div>
            </Card>
          </motion.div>

          <motion.div variants={cardVariants}>
            <Card className="p-5 bg-[#1F2937]/40 backdrop-blur-sm rounded-xl border-t border-white/5">
              <div className="flex flex-col">
                <p className="text-gray-400 text-xs font-medium">{t("STATS.UNCLAIMED_PROFIT")}</p>
                <div className="flex items-center gap-2 mt-1">
                  <div className="w-[140px]">
                    <AnimatedNumber
                      className="text-2xl font-bold text-white flex items-center"
                      decimals={2}
                      duration={1.2}
                      prefix={<CoinIcon className="h-5 w-5 text-[#EA384D] inline mr-1" />}
                      value={
                        stats?.totalUnclaimedProfit
                          ? new Decimal(stats.totalUnclaimedProfit).toNumber()
                          : 0
                      }
                    />
                  </div>
                </div>
                <Button
                  className="h-6 w-24 absolute right-2 bottom-2 px-3 bg-[#EA384D] text-white text-xs font-medium shadow-lg hover:bg-[#EA384D]/80 disabled:opacity-50 disabled:cursor-not-allowed"
                  isDisabled={
                    (stats?.totalUnclaimedProfit
                      ? new Decimal(stats.totalUnclaimedProfit).toNumber()
                      : 0) <= 0 || isClaiming
                  }
                  isLoading={isClaiming}
                  radius="full"
                  size="sm"
                  onPress={handleClaim}
                >
                  {t("STATS.CLAIM_BUTTON")}
                </Button>
              </div>
            </Card>
          </motion.div>
        </motion.div>

        <motion.div variants={itemVariants}>
          <Card className="p-3 sm:p-5 bg-[#1F2937]/40 backdrop-blur-sm rounded-xl border-t border-white/5">
            <motion.div
              animate={{ opacity: 1 }}
              className="flex flex-col gap-3"
              initial={{ opacity: 0 }}
              transition={{ delay: 0.4 }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-medium text-white">
                    {hasExistingCode
                      ? t("REFERRAL_LINK.TITLE_EXISTING")
                      : t("REFERRAL_LINK.TITLE_CREATE")}
                  </h2>
                  <Tooltip
                    showArrow
                    classNames={{
                      content:
                        "py-2 px-4 shadow-xl bg-gradient-to-br from-slate-900/95 to-slate-800/95 backdrop-blur-xl border border-slate-700/50",
                      arrow: "bg-slate-800",
                    }}
                    content={
                      <div className="p-2 max-w-xs">
                        <p className="text-sm font-semibold mb-2 text-white">
                          {t("REFERRAL_LINK.GUIDELINES.TITLE")}
                        </p>
                        <ul className="text-xs space-y-1.5 text-slate-300">
                          <li className="flex items-center gap-2">
                            <div className="w-1 h-1 bg-accent rounded-full shrink-0" />
                            {t("REFERRAL_LINK.GUIDELINES.MAX_LENGTH")}
                          </li>
                          <li className="flex items-center gap-2">
                            <div className="w-1 h-1 bg-accent rounded-full shrink-0" />
                            {t("REFERRAL_LINK.GUIDELINES.ALPHANUMERIC_ONLY")}
                          </li>
                          <li className="flex items-center gap-2">
                            <div className="w-1 h-1 bg-accent rounded-full shrink-0" />
                            {t("REFERRAL_LINK.GUIDELINES.NO_SPECIAL_CHARS")}
                          </li>
                          {!hasExistingCode && (
                            <li className="flex items-center gap-2 text-yellow-300 font-medium mt-2 pt-2 border-t border-slate-600">
                              <div className="w-1 h-1 bg-yellow-300 rounded-full shrink-0" />
                              {t("REFERRAL_LINK.GUIDELINES.CANNOT_EDIT_WARNING")}
                            </li>
                          )}
                        </ul>
                      </div>
                    }
                    placement="top"
                  >
                    <InfoIcon className="h-4 w-4 text-gray-400 hover:text-white transition-colors cursor-help" />
                  </Tooltip>
                </div>
                <div className="flex items-center gap-2">
                  {hasUnsavedChanges && (
                    <motion.div
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex items-center gap-1 text-xs text-roblox"
                      initial={{ opacity: 0, scale: 0.8 }}
                    >
                      <WarningCircleIcon className="h-3 w-3" />
                      <span>{t("REFERRAL_LINK.STATUS.UNSAVED_CHANGES")}</span>
                    </motion.div>
                  )}
                </div>
              </div>

              {/* Save Confirmation Modal */}
              <Modal
                backdrop="blur"
                classNames={{
                  backdrop: "bg-black/60 backdrop-blur-sm",
                  base: "bg-gradient-to-bl from-black to-dark border border-slate-800 shadow-xl",
                  header: "border-b border-slate-700 pb-4",
                  body: "py-6",
                  footer: "border-t border-slate-700 pt-4",
                }}
                isOpen={showSaveConfirmation}
                placement="center"
                onClose={() => setShowSaveConfirmation(false)}
              >
                <ModalContent>
                  <ModalHeader className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-10 h-10 rounded-full bg-linear-to-br from-accent/20 to-roblox/20 border border-accent/30">
                      <LockIcon className="h-5 w-5 text-accent" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-white">
                        {t("CONFIRMATION_MODAL.TITLE")}
                      </h3>
                      <p className="text-sm text-slate-400 font-normal">
                        {t("CONFIRMATION_MODAL.SUBTITLE")}
                      </p>
                    </div>
                  </ModalHeader>
                  <ModalBody>
                    <div className="space-y-4">
                      <div className="p-4 rounded-lg bg-slate-800/30 border border-slate-700">
                        <div className="flex items-center gap-3 mb-3">
                          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-accent/20 border border-accent/30">
                            <LinkSimpleIcon className="h-4 w-4 text-accent" />
                          </div>
                          <div>
                            <h4 className="text-white font-medium">
                              {t("CONFIRMATION_MODAL.REFERRAL_CODE_SECTION")}
                            </h4>
                            <p className="text-slate-300 text-sm">
                              bloxswaps.com/r/
                              <span className="text-white font-mono">{referralCode}</span>
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="p-4 rounded-lg bg-slate-800/50 border border-slate-700">
                        <h4 className="text-white font-medium mb-2 flex items-center gap-2">
                          <WarningIcon className="h-4 w-4 text-roblox" />
                          {t("CONFIRMATION_MODAL.NOTICE_SECTION")}
                        </h4>
                        <p className="text-slate-300 text-sm leading-relaxed">
                          {t("CONFIRMATION_MODAL.NOTICE_TEXT")}
                        </p>
                      </div>
                    </div>
                  </ModalBody>
                  <ModalFooter>
                    <Button
                      className="border-slate-700 text-slate-300 hover:bg-slate-800/50"
                      variant="bordered"
                      onPress={() => setShowSaveConfirmation(false)}
                    >
                      {t("CONFIRMATION_MODAL.CANCEL_BUTTON")}
                    </Button>
                    <Button
                      className="bg-linear-to-r from-accent to-roblox text-white font-medium shadow-lg hover:from-accent/90 hover:to-roblox/90"
                      isLoading={isUpdating}
                      onPress={confirmSave}
                    >
                      {t("CONFIRMATION_MODAL.CREATE_BUTTON")}
                    </Button>
                  </ModalFooter>
                </ModalContent>
              </Modal>

              {/* Existing Code Notice */}
              {hasExistingCode && (
                <motion.div
                  animate={{ opacity: 1, y: 0 }}
                  className="p-3 bg-slate-800/30 border border-slate-700 rounded-lg"
                  initial={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.3 }}
                >
                  <div className="flex items-start gap-2">
                    <LockIcon className="h-4 w-4 text-accent mt-0.5 shrink-0" />
                    <div className="text-sm">
                      <p className="text-white font-medium mb-1">{t("CODE_LOCKED_NOTICE.TITLE")}</p>
                      <p className="text-slate-300 text-xs leading-relaxed">
                        {t("CODE_LOCKED_NOTICE.DESCRIPTION")}
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
              <div className="relative">
                <Input
                  aria-label={t("REFERRAL_LINK.INPUT.ARIA_LABEL")}
                  classNames={{
                    base: "bg-black/20 group",
                    mainWrapper: "h-full",
                    inputWrapper: cn(
                      // Base styles
                      "h-12 bg-dark/80 rounded-xl shadow-xl backdrop-blur-xl transition-all duration-200",
                      // Border states
                      "border-1",
                      {
                        "border-roblox/40 [&:hover:not(:has(button:hover))]:border-roblox/60":
                          validationError && isEditing,
                        "border-green-500/40 [&:hover:not(:has(button:hover))]:border-green-500/60":
                          isCodeValid && isEditing,
                        "border-accent/40 [&:hover:not(:has(button:hover))]:border-accent/60":
                          (isEditing && !validationError && !isCodeValid) || !isEditing,
                        "border-slate-700 [&:hover:not(:has(button:hover))]:border-slate-600":
                          !isEditing && !validationError && !isCodeValid,
                      },
                      // Focus state
                      isEditing && "group-data-[focused=true]:border-accent/40",
                      // Disabled state
                      "data-[disabled=true]:opacity-70",
                    ),
                    innerWrapper: "focus:outline-none",
                    input: cn(
                      // Base text styles
                      "text-xs sm:text-sm font-mono text-white/90",
                      // Placeholder and disabled states
                      "placeholder:text-slate-500 group-data-[disabled=true]:text-slate-400",
                      // Remove all default borders and outlines
                      "outline-none focus:outline-none focus:ring-0 !border-none",
                    ),
                  }}
                  color={
                    validationError && isEditing
                      ? "danger"
                      : isCodeValid && isEditing
                        ? "success"
                        : "default"
                  }
                  description={
                    <TypewriterText
                      text={
                        hasExistingCode
                          ? t("REFERRAL_LINK.INPUT.DESCRIPTION_LOCKED")
                          : isEditing
                            ? t("REFERRAL_LINK.INPUT.DESCRIPTION_EDITING")
                            : t("REFERRAL_LINK.INPUT.DESCRIPTION_CREATE")
                      }
                    />
                  }
                  endContent={
                    <div className="text-xs text-slate-400 pr-1 flex items-center gap-1">
                      <span className="hidden sm:inline">{referralCode?.length || 0}/25</span>
                      <Divider className="mx-2 h-4 hidden sm:block" orientation="vertical" />
                      <motion.div
                        animate={{ opacity: 1, x: 0 }}
                        className="flex items-center gap-1"
                        initial={{ opacity: 0, x: 10 }}
                        transition={{ delay: 0.5, duration: 0.3 }}
                      >
                        <Tooltip
                          classNames={{
                            content:
                              "py-2 px-3 shadow-xl bg-gradient-to-br from-slate-900/95 to-slate-800/95 backdrop-blur-xl border border-slate-700/50",
                            arrow: "bg-slate-800",
                          }}
                          content={
                            <span className="text-sm">
                              {isCopied ? (
                                <span className="text-green-400 flex items-center gap-1.5">
                                  <CheckIcon className="h-3 w-3" />
                                  {t("REFERRAL_LINK.COPY.COPIED_TOOLTIP")}
                                </span>
                              ) : (
                                t("REFERRAL_LINK.COPY.TOOLTIP")
                              )}
                            </span>
                          }
                          placement="top"
                        >
                          <Button
                            isIconOnly
                            aria-label={
                              isCopied
                                ? t("REFERRAL_LINK.COPY.COPIED_ARIA")
                                : t("REFERRAL_LINK.COPY.COPY_ARIA")
                            }
                            className="w-7 h-7 bg-dark/80 hover:bg-accent/10 data-[pressed=true]:bg-accent/20 transition-all"
                            radius="lg"
                            size="sm"
                            variant="flat"
                            onPress={handleCopy}
                          >
                            <AnimatePresence initial={false} mode="wait">
                              <IconWrapper
                                key={isCopied ? "check" : "copy"}
                                animate="animate"
                                exit="exit"
                                initial="initial"
                                transition={{ duration: 0.15, ease: "easeOut" }}
                                variants={iconVariants}
                              >
                                {isCopied ? (
                                  <div className="text-green-500">
                                    <CheckIcon className="h-4 w-4" />
                                  </div>
                                ) : (
                                  <div className="text-slate-400 hover:text-accent transition-colors">
                                    <CopyIcon className="h-4 w-4" />
                                  </div>
                                )}
                              </IconWrapper>
                            </AnimatePresence>
                          </Button>
                        </Tooltip>
                        {!hasExistingCode && (
                          <Tooltip
                            classNames={{
                              content:
                                "py-2 px-3 shadow-xl bg-gradient-to-br from-slate-900/95 to-slate-800/95 backdrop-blur-xl border border-slate-700/50",
                              arrow: "bg-slate-800",
                            }}
                            content={
                              <span className="text-sm">
                                {isEditing
                                  ? canSave
                                    ? t("REFERRAL_LINK.EDIT.SAVE_TOOLTIP")
                                    : t("REFERRAL_LINK.EDIT.CANCEL_TOOLTIP")
                                  : t("REFERRAL_LINK.EDIT.CREATE_TOOLTIP")}
                              </span>
                            }
                            placement="top"
                          >
                            <Button
                              isIconOnly
                              aria-label={
                                isEditing
                                  ? t("REFERRAL_LINK.EDIT.SAVE_CANCEL_ARIA")
                                  : t("REFERRAL_LINK.EDIT.CREATE_ARIA")
                              }
                              className={`w-7 h-7 bg-dark/80 transition-all ${
                                canSave
                                  ? "hover:bg-accent/20 data-[pressed=true]:bg-accent/30"
                                  : "hover:bg-slate-800/50 data-[pressed=true]:bg-slate-700/50"
                              }`}
                              isDisabled={hasExistingCode || isUpdating}
                              isLoading={isUpdating}
                              radius="lg"
                              size="sm"
                              variant="flat"
                              onPress={() => {
                                if (!isEditing) {
                                  handleEdit();
                                } else if (canSave) {
                                  handleSave();
                                } else {
                                  setIsEditing(false);
                                  setHasUnsavedChanges(false);
                                }
                              }}
                            >
                              <AnimatePresence initial={false} mode="wait">
                                <IconWrapper
                                  key={isEditing ? "save" : "edit"}
                                  animate="animate"
                                  exit="exit"
                                  initial="initial"
                                  transition={{ duration: 0.15, ease: "easeOut" }}
                                  variants={iconVariants}
                                >
                                  {isEditing ? (
                                    canSave ? (
                                      <div className="text-green-500">
                                        <CheckIcon className="h-4 w-4" />
                                      </div>
                                    ) : (
                                      <div className="text-red-400">
                                        <XIcon className="h-4 w-4" />
                                      </div>
                                    )
                                  ) : (
                                    <div className="text-slate-400 hover:text-accent transition-colors">
                                      <PencilSimpleIcon className="h-4 w-4" />
                                    </div>
                                  )}
                                </IconWrapper>
                              </AnimatePresence>
                            </Button>
                          </Tooltip>
                        )}
                      </motion.div>
                    </div>
                  }
                  errorMessage={validationError}
                  isInvalid={!!validationError && isEditing}
                  isReadOnly={hasExistingCode || !isEditing}
                  maxLength={25}
                  pattern="[a-zA-Z0-9]+"
                  placeholder={t("REFERRAL_LINK.INPUT.PLACEHOLDER")}
                  radius="lg"
                  spellCheck="false"
                  startContent={
                    <div className="flex-none pl-2 sm:pl-3 pr-2 text-slate-500 font-mono text-xs sm:text-sm border-r border-slate-700 py-1.5">
                      bloxswaps.com{locale === "en" ? "" : `/${locale}`}/trade-mm2?ref=
                    </div>
                  }
                  validate={isEditing ? validateCode : undefined}
                  value={referralCode}
                  variant="flat"
                  onValueChange={handleCodeChange}
                />
              </div>
            </motion.div>
          </Card>
        </motion.div>
      </motion.div>
    </div>
  );
}
