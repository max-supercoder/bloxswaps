"use client";

import {
  Avatar,
  Button,
  Kbd,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
} from "@heroui/react";
import {
  ArrowRightIcon,
  ArrowSquareOutIcon,
  ArrowsClockwiseIcon,
  CopyIcon,
  SignOutIcon,
  UserIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useIsMobile } from "@web/src/hooks/util/useDeviceType";
import { useRouter } from "@web/src/i18n/navigation";
import { useAuthStore } from "@web/src/stores/auth";
import { motion } from "framer-motion";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { ImCheckmark } from "react-icons/im";
import { SiRoblox } from "react-icons/si";

// Define a type for the multi-step login process
type LoginStep = "username" | "verification" | "confirm-identity";

// Interface for user identity verification
interface UserIdentity {
  username: string;
  displayName?: string;
  avatarUrl?: string;
  userId?: string;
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

  // Fetch user identity from Roblox
  const fetchRobloxIdentity = useCallback(
    async (username: string): Promise<UserIdentity | null> => {
      setDisplayedError(null);
      try {
        const response = await fetch(
          `/api/roblox/identity?username=${encodeURIComponent(username)}`,
        );
        if (response.ok) {
          const data = await response.json();
          if (!data.userId || data.userId.length === 0) {
            setDisplayedError(t("USER_NOT_FOUND_ERROR"));
            return null;
          }
          return {
            username: data.username || username,
            displayName: data.displayName || username,
            avatarUrl: data.avatarUrl || "",
            userId: data.userId || "",
          };
        } else {
          setDisplayedError(
            t("FETCH_IDENTITY_ERROR", { status: response.status.toString() }),
          );
          return null;
        }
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

    try {
      // Set local loading state to show we're fetching
      setFetchingIdentity(true);

      // Fetch the Roblox identity for confirmation
      const identity = await fetchRobloxIdentity(username);

      if (!identity || !identity.userId || !identity.userId.length) {
        setDisplayedError(t("INVALID_USERNAME_ERROR"));
        setFetchingIdentity(false);
        return;
      }

      setUserIdentity(identity);

      // Move to identity confirmation step instead of directly to verification
      setStep("confirm-identity");
    } catch (error) {
      console.error("Error fetching identity:", error);
      setDisplayedError(t("FETCH_PROFILE_ERROR"));
    } finally {
      setFetchingIdentity(false);
    }
  }, [username, fetchRobloxIdentity, t]);

  // Once identity is confirmed, proceed to verification step
  const handleConfirmIdentity = useCallback(async () => {
    if (!userIdentity) return;

    try {
      // Get the passphrase now that user confirmed their identity
      await getPassphrase(userIdentity.username);

      // Store the confirmed identity for later
      // We'll use it when logging in after verification

      // Move to verification step
      setStep("verification");
    } catch (error) {
      console.error("Error getting passphrase:", error);
    }
  }, [userIdentity, getPassphrase]);

  const handleVerifyLogin = useCallback(async () => {
    if (!userIdentity) return;

    try {
      // First verify the passphrase on the profile
      const verification = await verifyLogin(userIdentity.username);

      if (verification) {
        // Now complete the login with the full identity info
        const success = await setIdentity({
          username: userIdentity.username,
          displayName: userIdentity.displayName,
          userId: userIdentity.userId,
          avatarUrl: userIdentity.avatarUrl,
        });

        if (success) {
          // Complete the login process
          closeLoginModal();
          // Reset the step to the username step
          setStep("username");
          // Redirect to trade page after successful login
          router.push(
            {
              pathname: "/trade-mm2",
              query: { ...Object.fromEntries(searchParams.entries()) },
            },
            { locale },
          );
        }
      }
    } catch (error) {
      console.error("Error verifying login:", error);
    }
  }, [
    userIdentity,
    verifyLogin,
    setIdentity,
    closeLoginModal,
    router,
    searchParams,
    locale,
  ]);

  const isMobile = useIsMobile();

  const openRobloxProfile = useCallback(() => {
    if (userIdentity?.userId) {
      if (isMobile) {
        window.open(
          `roblox://navigation/profile_card?userId=${userIdentity.userId}`,
          "_blank",
        );
      } else {
        window.open(
          `https://www.roblox.com/users/${userIdentity.userId}/profile`,
          "_blank",
        );
      }
    } else {
      // If we don't have the ID, fall back to the general profile page
      window.open("https://www.roblox.com/my/profile", "_blank");
    }
  }, [userIdentity, isMobile]);

  const copyPassphraseToClipboard = () => {
    if (passphrase) {
      navigator.clipboard.writeText(passphrase);
      setCopiedToClipboard(true);
      setTimeout(() => setCopiedToClipboard(false), 2000);
    }
  };

  const resetAndClose = () => {
    setStep("username");
    setUsername("");
    setUserIdentity(null);
    setDisplayedError(null);
    closeLoginModal();
  };

  // Refresh passphrase
  const refreshPassphrase = async () => {
    if (!userIdentity || refreshingPassphrase) return;

    try {
      setRefreshingPassphrase(true);
      // Request a new passphrase from the auth store
      await getPassphrase(userIdentity.username);
    } catch (error) {
      console.error("Error refreshing passphrase:", error);
    } finally {
      setRefreshingPassphrase(false);
    }
  };

  // Handle keyboard events
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // If Enter key is pressed
      if (e.key === "Enter") {
        e.preventDefault();

        if (step === "username" && username.trim()) {
          handleUsernameSubmit();
        } else if (step === "confirm-identity" && userIdentity) {
          handleConfirmIdentity();
        } else if (step === "verification" && userIdentity) {
          handleVerifyLogin();
        }
      }
    },
    [
      step,
      username,
      userIdentity,
      handleUsernameSubmit,
      handleConfirmIdentity,
      handleVerifyLogin,
    ],
  );

  // Set up keyboard listener when modal is open
  useEffect(() => {
    if (isLoginModalOpen) {
      document.addEventListener("keydown", handleKeyDown);
    }

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isLoginModalOpen, handleKeyDown]);

  // Handle Enter key for the username input
  const handleInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleUsernameSubmit();
    }
  };

  // Split passphrase into individual words
  const passphraseWords = passphrase ? passphrase.split(" ") : [];

  return (
    <Modal
      hideCloseButton
      backdrop="blur"
      classNames={{
        backdrop: "bg-black/60 backdrop-blur-sm",
        base: "bg-gradient-to-bl from-black to-dark border border-slate-800 shadow-xl",
        body: "p-6",
        header: "border-b border-slate-700",
        footer: "border-t border-slate-700",
      }}
      isDismissable={false}
      isKeyboardDismissDisabled={true}
      isOpen={isLoginModalOpen}
      placement="center"
      onClose={resetAndClose}
    >
      <ModalContent>
        <ModalHeader className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <SiRoblox className="h-6 w-6 text-[#fa4257]" />
            <span className="text-white font-bold text-lg">{t("TITLE")}</span>
          </div>
          <Button
            isIconOnly
            aria-label="Close"
            className="text-slate-400 hover:text-white"
            variant="light"
            onPress={resetAndClose}
          >
            <XIcon size={18} />
          </Button>
        </ModalHeader>

        <ModalBody>
          {step === "username" && (
            <motion.div
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col gap-6"
              initial={{ opacity: 0, y: 10 }}
            >
              <span className="text-slate-300 text-sm">
                {t("ENTER_USERNAME")}
              </span>

              <div className="flex flex-col gap-2">
                <label
                  className="text-sm font-medium text-slate-300"
                  htmlFor="roblox-username"
                >
                  <span className="text-white text-sm">
                    {t("ROBLOX_USERNAME")}
                  </span>
                </label>
                <div className="relative">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                    <SiRoblox className="h-5 w-5" />
                  </div>
                  <input
                    autoComplete="off"
                    className="w-full bg-black/30 border border-slate-700 rounded-lg py-3 pl-10 pr-4 text-white placeholder:text-slate-500 focus:border-[#fa4257] focus:outline-none focus:ring-1 focus:ring-[#fa4257]"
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
                </div>
                <div className="hidden lg:flex justify-end mt-1">
                  <div className="flex items-center gap-1 text-xs text-slate-400">
                    <span>{t("PRESS_ENTER_TO_CONTINUE")}</span>
                    <Kbd
                      className="bg-slate-800/60 border-slate-700 text-[#fa4257]"
                      keys="enter"
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {step === "confirm-identity" && userIdentity && (
            <motion.div
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col gap-6"
              initial={{ opacity: 0, y: 10 }}
            >
              <div className="flex flex-col items-center gap-4">
                <p className="text-slate-300 text-sm text-center">
                  <span>{t("IS_THIS_YOUR_ACCOUNT")}</span>
                </p>

                <div className="flex flex-col items-center gap-4 bg-slate-800/30 p-6 rounded-lg border border-slate-700">
                  {/* User avatar */}
                  <div className="relative">
                    <Avatar
                      alt={userIdentity.displayName || userIdentity.username}
                      className="w-24 h-24 border-4 border-[#fa4257]/20"
                      fallback={
                        <div className="w-24 h-24 rounded-full bg-[#1A1D26] flex items-center justify-center">
                          <SiRoblox className="h-12 w-12 text-[#fa4257]" />
                        </div>
                      }
                      src={userIdentity.avatarUrl}
                    />
                  </div>

                  {/* User info */}
                  <div className="flex flex-col items-center gap-1">
                    <h3 className="text-white font-bold text-lg">
                      <span>{userIdentity.displayName}</span>
                    </h3>
                    <p className="text-slate-400 text-sm">
                      <span>@{userIdentity.username}</span>
                    </p>
                    {userIdentity.userId && (
                      <p className="text-slate-500 text-xs">
                        <span>ID: {userIdentity.userId}</span>
                      </p>
                    )}
                  </div>

                  {/* View profile button */}
                  <Button
                    className="mt-2 bg-transparent border border-slate-700 text-slate-300 hover:bg-slate-800/50"
                    endContent={<UserIcon size={14} />}
                    onPress={openRobloxProfile}
                  >
                    <span>{t("VIEW_ROBLOX_PROFILE")}</span>
                  </Button>
                </div>

                <p className="text-slate-300 text-sm text-center mt-2">
                  <span>{t("CONFIRM_ACCOUNT_MESSAGE")}</span>
                </p>

                <div className="hidden lg:flex justify-center mt-1">
                  <div className="flex items-center gap-1 text-xs text-slate-400">
                    <span>{t("PRESS_ENTER_TO_CONFIRM")}</span>
                    <Kbd
                      className="bg-slate-800/60 border-slate-700 text-[#fa4257]"
                      keys="enter"
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {step === "verification" && (
            <motion.div
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col gap-6"
              initial={{ opacity: 0, y: 10 }}
            >
              <div className="flex flex-col gap-3">
                <div className="flex justify-between items-center">
                  <p className="text-slate-300 text-sm">
                    <span>{t("VERIFICATION_INSTRUCTIONS")}</span>
                  </p>
                </div>

                <div className="relative">
                  <button
                    className="p-4 bg-slate-800/50 border border-slate-700 rounded-md flex flex-wrap gap-2 cursor-pointer"
                    tabIndex={0}
                    type="button"
                    onClick={copyPassphraseToClipboard}
                    onKeyUp={() => {
                      return false;
                    }}
                  >
                    {passphraseWords.length > 0 ? (
                      passphraseWords.map((word, index) => (
                        <motion.span
                          key={`${word}-passphrase-word`}
                          animate={{ opacity: 1, scale: 1 }}
                          className="bg-linear-to-r from-roblox/30 to-roblox/10 text-roblox px-2.5 py-1 rounded-md text-sm font-medium border border-[#fa4257]/20 shadow-sm"
                          initial={{ opacity: 0, scale: 0.8 }}
                          transition={{ delay: index * 0.05 }}
                        >
                          {word}
                        </motion.span>
                      ))
                    ) : (
                      <div className="w-full flex gap-2 flex-wrap">
                        {[...Array(12)].map((_, index) => (
                          <div
                            // biome-ignore lint/suspicious/noArrayIndexKey: <It's already a unique key for this case>
                            key={`passphrase-skeleton-${index}`}
                            className="h-8 bg-slate-700/30 animate-pulse rounded-md w-16"
                          />
                        ))}
                      </div>
                    )}
                  </button>

                  <Button
                    isIconOnly
                    aria-label="Copy passphrase"
                    className="absolute -top-2 -right-2 bg-roblox text-white shadow-md hover:bg-roblox/90 p-1.5 rounded-full"
                    onPress={copyPassphraseToClipboard}
                  >
                    {copiedToClipboard ? (
                      <span className="text-xs font-semibold">
                        <ImCheckmark size={14} />
                      </span>
                    ) : (
                      <CopyIcon size={14} />
                    )}
                  </Button>
                </div>

                <div className="flex justify-center mt-1">
                  <Button
                    className="bg-transparent border border-slate-700 text-slate-300 hover:bg-slate-800/50 gap-2 py-1"
                    isLoading={refreshingPassphrase}
                    size="sm"
                    onPress={refreshPassphrase}
                  >
                    {!refreshingPassphrase && (
                      <>
                        <ArrowsClockwiseIcon size={14} />
                        <span>{t("GET_NEW_PASSPHRASE")}</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <p className="text-slate-300 text-sm font-medium">
                  <span>{t("INSTRUCTIONS")}</span>
                </p>
                <ol className="list-decimal list-inside text-slate-300 text-sm space-y-2 ml-1">
                  <li>
                    <span>{t("STEP_1")}</span>
                  </li>
                  <li>
                    <span>{t("STEP_2")}</span>
                  </li>
                  <li>
                    <span>{t("STEP_3")}</span>
                  </li>
                  <li>
                    <span>{t("STEP_4")}</span>
                  </li>
                </ol>

                <Button
                  className="mt-2 bg-transparent border border-slate-700 text-slate-300 hover:bg-slate-800/50"
                  endContent={<ArrowSquareOutIcon size={14} />}
                  onPress={openRobloxProfile}
                >
                  <span>{t("OPEN_ROBLOX_PROFILE")}</span>
                </Button>

                <div className="hidden lg:flex justify-center mt-3">
                  <div className="flex items-center gap-1 text-xs text-slate-400">
                    <span>{t("PRESS_ENTER_TO_VERIFY")}</span>
                    <Kbd
                      className="bg-slate-800/60 border-slate-700 text-[#fa4257]"
                      keys="enter"
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {displayedError && (
            <p className="text-[#fa4257] text-sm mt-2 px-1">
              <span>{displayedError}</span>
            </p>
          )}
        </ModalBody>

        <ModalFooter>
          {step === "username" && (
            <Button
              fullWidth
              className="bg-btn-grad border-[#fa4257] border-1 text-white font-semibold"
              endContent={<ArrowRightIcon size={16} />}
              isLoading={isLoading || fetchingIdentity}
              onPress={handleUsernameSubmit}
            >
              <span>{t("CONTINUE")}</span>
            </Button>
          )}

          {step === "confirm-identity" && (
            <div className="w-full flex flex-col gap-2">
              <Button
                fullWidth
                className="bg-btn-grad border-roblox border-1 text-white font-semibold"
                isLoading={isPassphraseLoading}
                onPress={handleConfirmIdentity}
              >
                <span>{t("YES_ITS_ME")}</span>
              </Button>
              <Button
                className="text-slate-300"
                endContent={<SignOutIcon size={14} />}
                variant="light"
                onPress={() => {
                  setStep("username");
                  setUserIdentity(null);
                }}
              >
                <span>{t("NO_TRY_AGAIN")}</span>
              </Button>
            </div>
          )}

          {step === "verification" && (
            <div className="w-full flex flex-col gap-2">
              <Button
                fullWidth
                className="bg-btn-grad border-roblox border-1 text-white font-semibold"
                isLoading={isLoading}
                onPress={handleVerifyLogin}
              >
                <span>{t("VERIFY")}</span>
              </Button>
              <Button
                className="text-slate-300"
                variant="light"
                onPress={() => setStep("confirm-identity")}
              >
                <span>{t("BACK")}</span>
              </Button>
            </div>
          )}
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
