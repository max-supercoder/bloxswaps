"use client";

import {
  Button,
  InputGroup,
  Kbd,
  Label,
  Modal,
  Spinner,
  TextField,
} from "@heroui/react";
import {
  ArrowRightIcon,
  ArrowSquareOutIcon,
  ArrowsClockwiseIcon,
  CopyIcon,
  SignOutIcon,
  UserIcon,
} from "@phosphor-icons/react";
import RobloxAvatar from "@web/src/components/ui/common/RobloxAvatar";
import { useIsMobile } from "@web/src/hooks/util/useDeviceType";
import { useRouter } from "@web/src/i18n/navigation";
import { useAuthStore } from "@web/src/stores/auth";
import { motion } from "motion/react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { ImCheckmark } from "react-icons/im";
import { SiRoblox } from "react-icons/si";

type LoginStep = "username" | "verification" | "confirm-identity";

interface UserIdentity {
  username: string;
  displayName?: string;
  avatarUrl?: string;
  userId?: string;
}

const PASSPHRASE_SKELETON_KEYS = Array.from(
  { length: 12 },
  (_, index) => `passphrase-skeleton-${index + 1}`,
);

function EnterHint({ label }: { label: string }) {
  return (
    <div className="hidden justify-end lg:flex">
      <div className="flex items-center gap-1 text-xs text-slate-400">
        <span>{label}</span>
        <Kbd className="border border-slate-700 bg-slate-800/60 px-2 py-0.5 text-[#fa4257]">
          <Kbd.Abbr keyValue="enter" />
        </Kbd>
      </div>
    </div>
  );
}

export default function LoginModal() {
  const t = useTranslations("LOGIN_MODAL");
  const {
    getPassphrase,
    verifyLogin,
    isLoading,
    passphrase,
    setIdentity,
    isPassphraseLoading,
    closeLoginModal,
    isLoginModalOpen,
  } = useAuthStore();

  const [username, setUsername] = useState("");
  const [step, setStep] = useState<LoginStep>("username");
  const [copiedToClipboard, setCopiedToClipboard] = useState(false);
  const [userIdentity, setUserIdentity] = useState<UserIdentity | null>(null);
  const [fetchingIdentity, setFetchingIdentity] = useState(false);
  const [refreshingPassphrase, setRefreshingPassphrase] = useState(false);
  const [displayedError, setDisplayedError] = useState<string | null>(null);
  const router = useRouter();
  const locale = useLocale();
  const searchParams = useSearchParams();
  const isMobile = useIsMobile();

  const fetchRobloxIdentity = useCallback(
    async (nextUsername: string): Promise<UserIdentity | null> => {
      setDisplayedError(null);

      try {
        const response = await fetch(
          `/api/roblox/identity?username=${encodeURIComponent(nextUsername)}`,
        );

        if (!response.ok) {
          setDisplayedError(
            t("FETCH_IDENTITY_ERROR", { status: response.status.toString() }),
          );
          return null;
        }

        const data = await response.json();
        if (!data.userId || data.userId.length === 0) {
          setDisplayedError(t("USER_NOT_FOUND_ERROR"));
          return null;
        }

        return {
          username: data.username || nextUsername,
          displayName: data.displayName || nextUsername,
          avatarUrl: data.avatarUrl || "",
          userId: data.userId || "",
        };
      } catch (error) {
        console.error("Error fetching Roblox identity:", error);
        setDisplayedError(t("CONNECTION_ERROR"));
        return null;
      }
    },
    [t],
  );

  const handleUsernameSubmit = useCallback(async () => {
    if (!username.trim()) return;
    setDisplayedError(null);
    setFetchingIdentity(true);

    try {
      const identity = await fetchRobloxIdentity(username);

      if (!identity?.userId) {
        setDisplayedError(t("INVALID_USERNAME_ERROR"));
        return;
      }

      setUserIdentity(identity);
      setStep("confirm-identity");
    } catch (error) {
      console.error("Error fetching identity:", error);
      setDisplayedError(t("FETCH_PROFILE_ERROR"));
    } finally {
      setFetchingIdentity(false);
    }
  }, [fetchRobloxIdentity, t, username]);

  const handleConfirmIdentity = useCallback(async () => {
    if (!userIdentity) return;

    try {
      await getPassphrase(userIdentity.username);
      setStep("verification");
    } catch (error) {
      console.error("Error getting passphrase:", error);
    }
  }, [getPassphrase, userIdentity]);

  const handleVerifyLogin = useCallback(async () => {
    if (!userIdentity) return;

    try {
      const verification = await verifyLogin(userIdentity.username);

      if (!verification) {
        return;
      }

      const success = await setIdentity({
        username: userIdentity.username,
        displayName: userIdentity.displayName,
        userId: userIdentity.userId,
        avatarUrl: userIdentity.avatarUrl,
      });

      if (!success) {
        return;
      }

      closeLoginModal();
      setStep("username");
      router.push(
        {
          pathname: "/trade-mm2",
          query: { ...Object.fromEntries(searchParams.entries()) },
        },
        { locale },
      );
    } catch (error) {
      console.error("Error verifying login:", error);
    }
  }, [
    closeLoginModal,
    locale,
    router,
    searchParams,
    setIdentity,
    userIdentity,
    verifyLogin,
  ]);

  const openRobloxProfile = useCallback(() => {
    if (userIdentity?.userId) {
      const url = isMobile
        ? `roblox://navigation/profile_card?userId=${userIdentity.userId}`
        : `https://www.roblox.com/users/${userIdentity.userId}/profile`;
      window.open(url, "_blank");
      return;
    }

    window.open("https://www.roblox.com/my/profile", "_blank");
  }, [isMobile, userIdentity]);

  const copyPassphraseToClipboard = () => {
    if (!passphrase) return;

    navigator.clipboard.writeText(passphrase);
    setCopiedToClipboard(true);
    setTimeout(() => setCopiedToClipboard(false), 2000);
  };

  const resetAndClose = () => {
    setStep("username");
    setUsername("");
    setUserIdentity(null);
    setDisplayedError(null);
    closeLoginModal();
  };

  const refreshPassphrase = async () => {
    if (!userIdentity || refreshingPassphrase) return;

    try {
      setRefreshingPassphrase(true);
      await getPassphrase(userIdentity.username);
    } catch (error) {
      console.error("Error refreshing passphrase:", error);
    } finally {
      setRefreshingPassphrase(false);
    }
  };

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key !== "Enter") return;

      e.preventDefault();

      if (step === "username" && username.trim()) {
        handleUsernameSubmit();
      } else if (step === "confirm-identity" && userIdentity) {
        handleConfirmIdentity();
      } else if (step === "verification" && userIdentity) {
        handleVerifyLogin();
      }
    },
    [
      handleConfirmIdentity,
      handleUsernameSubmit,
      handleVerifyLogin,
      step,
      userIdentity,
      username,
    ],
  );

  useEffect(() => {
    if (!isLoginModalOpen) {
      return;
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown, isLoginModalOpen]);

  const handleInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    handleUsernameSubmit();
  };

  const passphraseWords = passphrase ? passphrase.split(" ") : [];

  return (
    <Modal>
      <Modal.Backdrop
        isDismissable={false}
        isOpen={isLoginModalOpen}
        variant="blur"
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            resetAndClose();
          }
        }}
      >
        <Modal.Container size="lg" placement="center">
          <Modal.Dialog className="w-full max-w-md overflow-hidden rounded-[14px] border border-slate-800 bg-gradient-to-bl from-black to-dark p-0 shadow-xl">
            <Modal.Header className="relative flex min-h-[73px] items-center justify-center border-b border-slate-700 px-6 py-4">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute start-6 top-1/2 h-10 w-10 -translate-y-1/2"
              />
              <div className="flex items-center justify-center gap-2 text-center">
                <SiRoblox className="h-6 w-6 text-[#fa4257]" />
                <Modal.Heading className="text-lg font-bold text-white">
                  {t("TITLE")}
                </Modal.Heading>
              </div>
              <Modal.CloseTrigger className="absolute end-6 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-[12px] text-slate-400 transition-colors hover:bg-white/5 hover:text-white" />
            </Modal.Header>

            <Modal.Body className="flex flex-1 flex-col gap-3 p-6">
              {step === "username" ? (
                <motion.div
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-col gap-6"
                  initial={{ opacity: 0, y: 10 }}
                >
                  <span className="text-sm text-slate-300">
                    {t("ENTER_USERNAME")}
                  </span>

                  <div className="flex flex-col gap-2">
                    <TextField className="flex flex-col gap-2">
                      <Label className="text-sm font-medium text-white">
                        {t("ROBLOX_USERNAME")}
                      </Label>
                      <InputGroup className="h-12 min-h-12 overflow-hidden rounded-lg border border-slate-700 bg-black/30 shadow-none transition-colors focus-within:border-[#fa4257] focus-within:ring-1 focus-within:ring-[#fa4257]">
                        <InputGroup.Prefix className="pl-3 pr-2 text-slate-400">
                          <SiRoblox className="h-5 w-5" />
                        </InputGroup.Prefix>
                        <InputGroup.Input
                          autoComplete="off"
                          className="h-12 w-full bg-transparent py-3 pr-4 text-white placeholder:text-slate-500 outline-none"
                          id="roblox-username"
                          placeholder={t("USERNAME_PLACEHOLDER")}
                          type="text"
                          value={username}
                          onChange={(e) => {
                            setUsername(e.target.value);
                            setDisplayedError(null);
                          }}
                          onKeyDown={handleInputKeyDown}
                        />
                      </InputGroup>
                    </TextField>
                    <EnterHint label={t("PRESS_ENTER_TO_CONTINUE")} />
                  </div>
                </motion.div>
              ) : null}

              {step === "confirm-identity" && userIdentity ? (
                <motion.div
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-col gap-6"
                  initial={{ opacity: 0, y: 10 }}
                >
                  <p className="text-center text-sm text-slate-300">
                    {t("IS_THIS_YOUR_ACCOUNT")}
                  </p>

                  <div className="flex flex-col items-center gap-4 rounded-lg border border-slate-700 bg-slate-800/30 p-6">
                    <RobloxAvatar
                      alt={userIdentity.displayName || userIdentity.username}
                      className="h-24 w-24 border-4 border-[#fa4257]/20"
                      fallback={
                        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-[#1A1D26]">
                          <SiRoblox className="h-12 w-12 text-[#fa4257]" />
                        </div>
                      }
                      src={userIdentity.avatarUrl}
                    />

                    <div className="flex flex-col items-center gap-1">
                      <h3 className="text-lg font-bold text-white">
                        {userIdentity.displayName}
                      </h3>
                      <p className="text-sm text-slate-400">
                        @{userIdentity.username}
                      </p>
                      {userIdentity.userId ? (
                        <p className="text-xs text-slate-500">
                          ID: {userIdentity.userId}
                        </p>
                      ) : null}
                    </div>

                    <Button
                      className="mt-2 h-10 rounded-[12px] border border-slate-700 bg-transparent text-slate-300 hover:bg-slate-800/50"
                      onPress={openRobloxProfile}
                    >
                      <span>{t("VIEW_ROBLOX_PROFILE")}</span>
                      <UserIcon size={14} />
                    </Button>
                  </div>

                  <p className="mt-2 text-center text-sm text-slate-300">
                    {t("CONFIRM_ACCOUNT_MESSAGE")}
                  </p>

                  <EnterHint label={t("PRESS_ENTER_TO_CONFIRM")} />
                </motion.div>
              ) : null}

              {step === "verification" ? (
                <motion.div
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-col gap-6"
                  initial={{ opacity: 0, y: 10 }}
                >
                  <div className="flex flex-col gap-3">
                    <p className="text-sm text-slate-300">
                      {t("VERIFICATION_INSTRUCTIONS")}
                    </p>

                    <div className="relative">
                      <button
                        className="flex cursor-pointer flex-wrap gap-2 rounded-md border border-slate-700 bg-slate-800/50 p-4"
                        tabIndex={0}
                        type="button"
                        onClick={copyPassphraseToClipboard}
                        onKeyUp={() => false}
                      >
                        {passphraseWords.length > 0 ? (
                          passphraseWords.map((word, index) => (
                            <motion.span
                              key={`${word}-passphrase-word`}
                              animate={{ opacity: 1, scale: 1 }}
                              className="rounded-md border border-[#fa4257]/20 bg-linear-to-r from-roblox/30 to-roblox/10 px-2.5 py-1 text-sm font-medium text-roblox shadow-sm"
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
                                className="h-8 w-16 animate-pulse rounded-md bg-slate-700/30"
                              />
                            ))}
                          </div>
                        )}
                      </button>

                      <Button
                        aria-label="Copy passphrase"
                        className="absolute -right-2 -top-2 h-10 w-10 rounded-[12px] bg-roblox p-1.5 text-white shadow-md hover:bg-roblox/90"
                        isIconOnly
                        onPress={copyPassphraseToClipboard}
                      >
                        {copiedToClipboard ? (
                          <ImCheckmark size={14} />
                        ) : (
                          <CopyIcon size={14} />
                        )}
                      </Button>
                    </div>

                    <div className="flex justify-center">
                      <Button
                        className="h-10 gap-2 rounded-[12px] border border-slate-700 bg-transparent py-1 text-slate-300 hover:bg-slate-800/50"
                        isPending={refreshingPassphrase}
                        size="sm"
                        onPress={refreshPassphrase}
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
                    <p className="text-sm font-medium text-slate-300">
                      {t("INSTRUCTIONS")}
                    </p>
                    <ol className="ml-1 list-inside list-decimal space-y-2 text-sm text-slate-300">
                      <li>{t("STEP_1")}</li>
                      <li>{t("STEP_2")}</li>
                      <li>{t("STEP_3")}</li>
                      <li>{t("STEP_4")}</li>
                    </ol>

                    <Button
                      className="mt-2 h-10 rounded-[12px] border border-slate-700 bg-transparent text-slate-300 hover:bg-slate-800/50"
                      onPress={openRobloxProfile}
                    >
                      <span>{t("OPEN_ROBLOX_PROFILE")}</span>
                      <ArrowSquareOutIcon size={14} />
                    </Button>

                    <div className="hidden justify-center lg:flex">
                      <div className="flex items-center gap-1 text-xs text-slate-400">
                        <span>{t("PRESS_ENTER_TO_VERIFY")}</span>
                        <Kbd className="border border-slate-700 bg-slate-800/60 px-2 py-0.5 text-[#fa4257]">
                          <Kbd.Abbr keyValue="enter" />
                        </Kbd>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ) : null}

              {displayedError ? (
                <p className="mt-2 px-1 text-sm text-[#fa4257]">
                  {displayedError}
                </p>
              ) : null}
            </Modal.Body>

            <Modal.Footer className="flex flex-col gap-2 border-t border-slate-700 px-6 py-4">
              {step === "username" ? (
                <Button
                  fullWidth
                  className="h-10 rounded-[12px] border border-[#fa4257] bg-btn-grad font-semibold text-white"
                  isPending={isLoading || fetchingIdentity}
                  onPress={handleUsernameSubmit}
                >
                  {({ isPending }) => (
                    <>
                      {isPending ? <Spinner color="current" size="sm" /> : null}
                      <span>{t("CONTINUE")}</span>
                      {isPending ? null : <ArrowRightIcon size={16} />}
                    </>
                  )}
                </Button>
              ) : null}

              {step === "confirm-identity" ? (
                <div className="flex w-full flex-col gap-2">
                  <Button
                    fullWidth
                    className="h-10 rounded-[12px] border border-roblox bg-btn-grad font-semibold text-white"
                    isPending={isPassphraseLoading}
                    onPress={handleConfirmIdentity}
                  >
                    {({ isPending }) => (
                      <>
                        {isPending ? (
                          <Spinner color="current" size="sm" />
                        ) : null}
                        <span>{t("YES_ITS_ME")}</span>
                      </>
                    )}
                  </Button>
                  <Button
                    fullWidth
                    className="h-10 rounded-[12px] text-slate-300"
                    variant="tertiary"
                    onPress={() => {
                      setStep("username");
                      setUserIdentity(null);
                    }}
                  >
                    <span>{t("NO_TRY_AGAIN")}</span>
                    <SignOutIcon size={14} />
                  </Button>
                </div>
              ) : null}

              {step === "verification" ? (
                <div className="flex w-full flex-col gap-2">
                  <Button
                    fullWidth
                    className="h-10 rounded-[12px] border border-roblox bg-btn-grad font-semibold text-white"
                    isPending={isLoading}
                    onPress={handleVerifyLogin}
                  >
                    {({ isPending }) => (
                      <>
                        {isPending ? (
                          <Spinner color="current" size="sm" />
                        ) : null}
                        <span>{t("VERIFY")}</span>
                      </>
                    )}
                  </Button>
                  <Button
                    fullWidth
                    className="h-10 rounded-[12px] text-slate-300"
                    variant="tertiary"
                    onPress={() => setStep("confirm-identity")}
                  >
                    <span>{t("BACK")}</span>
                  </Button>
                </div>
              ) : null}
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
