"use client";

import { LoginMethod } from "@bloxswaps/common";
import { Button, Modal, Spinner } from "@heroui/react";
import { ArrowRightIcon, SignOutIcon } from "@phosphor-icons/react";
import { useIsMobile } from "@web/src/hooks/util/useDeviceType";
import { useRouter } from "@web/src/i18n/navigation";
import { useAuthStore } from "@web/src/stores/auth";
import { isAxiosError } from "axios";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { SiRoblox } from "react-icons/si";
import ConfirmIdentityStep from "./ConfirmIdentityStep";
import FriendRequestsStep from "./FriendRequestsStep";
import MethodStep from "./MethodStep";
import PassphraseStep from "./PassphraseStep";
import type { LoginStep, UserIdentity } from "./types";
import UsernameStep from "./UsernameStep";

// The username field owns its own Enter handling, so the document listener must not fire for it too
const USERNAME_INPUT_ID = "roblox-username";

export default function LoginModal() {
  const t = useTranslations("LOGIN_MODAL");
  const {
    closeLoginModal,
    friendChallengeBots,
    friendRequestsReceived,
    getFriendChallenge,
    getPassphrase,
    isFriendChallengeLoading,
    isLoading,
    isLoginModalOpen,
    isPassphraseLoading,
    passphrase,
    setIdentity,
    verifyLogin,
  } = useAuthStore();

  const [username, setUsername] = useState("");
  const [step, setStep] = useState<LoginStep>("username");
  const [copiedToClipboard, setCopiedToClipboard] = useState(false);
  const [userIdentity, setUserIdentity] = useState<UserIdentity | null>(null);
  const [fetchingIdentity, setFetchingIdentity] = useState(false);
  const [refreshingPassphrase, setRefreshingPassphrase] = useState(false);
  const [refreshingBots, setRefreshingBots] = useState(false);
  const [displayedError, setDisplayedError] = useState<string | null>(null);
  const router = useRouter();
  const locale = useLocale();
  const searchParams = useSearchParams();
  const isMobile = useIsMobile();

  const openProfile = useCallback(
    (userId?: string) => {
      // noopener: window.open does not imply it the way a target=_blank anchor does, so without it
      // the page we open keeps a handle on this one.
      if (!userId) {
        window.open("https://www.roblox.com/my/profile", "_blank", "noopener");
        return;
      }

      window.open(
        isMobile
          ? `roblox://navigation/profile_card?userId=${userId}`
          : `https://www.roblox.com/users/${userId}/profile`,
        "_blank",
        "noopener",
      );
    },
    [isMobile],
  );

  const resetAndClose = useCallback(() => {
    setStep("username");
    setUsername("");
    setUserIdentity(null);
    setDisplayedError(null);
    closeLoginModal();
  }, [closeLoginModal]);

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
          isImpersonator: Boolean(data.isImpersonator),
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

  const chooseBio = useCallback(async () => {
    if (!userIdentity) return;
    setDisplayedError(null);

    try {
      await getPassphrase(userIdentity.username);
      setStep("passphrase");
    } catch (error) {
      console.error("Error getting passphrase:", error);
      setDisplayedError(t("FETCH_PROFILE_ERROR"));
    }
  }, [getPassphrase, t, userIdentity]);

  const chooseFriendRequests = useCallback(async () => {
    if (!userIdentity) return;
    setDisplayedError(null);

    try {
      await getFriendChallenge(userIdentity.username);
      setStep("friend-requests");
    } catch (error) {
      console.error("Error creating friend challenge:", error);
      setDisplayedError(t("FRIEND_CHALLENGE_ERROR"));
    }
  }, [getFriendChallenge, t, userIdentity]);

  const handleVerifyLogin = useCallback(
    async (loginMethod: LoginMethod) => {
      if (!userIdentity || userIdentity.isImpersonator) return;
      setDisplayedError(null);

      try {
        const verification = await verifyLogin(
          userIdentity.username,
          loginMethod,
        );

        if (!verification) return;

        const success = await setIdentity({
          username: userIdentity.username,
          displayName: userIdentity.displayName,
          userId: userIdentity.userId,
          avatarUrl: userIdentity.avatarUrl,
        });

        if (!success) return;

        resetAndClose();
        router.push(
          {
            pathname: "/trade-mm2",
            query: { ...Object.fromEntries(searchParams.entries()) },
          },
          { locale },
        );
      } catch (error) {
        console.error("Error verifying login:", error);
        // Without this a failed verify looks like a dead button — an expired challenge reports no
        // bots at all, so the per-bot ticks fall back to idle and say nothing on their own.
        // Only a plain string is shown: a validation error answers with an array of them.
        const message = isAxiosError(error)
          ? error.response?.data?.message
          : null;
        setDisplayedError(
          typeof message === "string" ? message : t("VERIFY_FAILED"),
        );
      }
    },
    [
      locale,
      resetAndClose,
      router,
      searchParams,
      setIdentity,
      t,
      userIdentity,
      verifyLogin,
    ],
  );

  const copyPassphraseToClipboard = () => {
    if (!passphrase) return;

    navigator.clipboard.writeText(passphrase);
    setCopiedToClipboard(true);
    setTimeout(() => setCopiedToClipboard(false), 2000);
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

  const refreshBots = async () => {
    if (!userIdentity || refreshingBots) return;

    try {
      setRefreshingBots(true);
      await getFriendChallenge(userIdentity.username);
    } catch (error) {
      console.error("Error refreshing challenge bots:", error);
    } finally {
      setRefreshingBots(false);
    }
  };

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key !== "Enter") return;
      // The username field submits on its own Enter, so letting this through would fetch twice
      if ((e.target as HTMLElement | null)?.id === USERNAME_INPUT_ID) return;

      e.preventDefault();

      if (step === "username" && username.trim()) handleUsernameSubmit();
      // Same guard the confirm button carries, or Enter walks an impersonator to a dead verify
      else if (
        step === "confirm-identity" &&
        userIdentity &&
        !userIdentity.isImpersonator
      )
        setStep("method");
      else if (step === "passphrase") handleVerifyLogin(LoginMethod.Passphrase);
      else if (step === "friend-requests")
        handleVerifyLogin(LoginMethod.FriendRequest);
    },
    [handleUsernameSubmit, handleVerifyLogin, step, userIdentity, username],
  );

  useEffect(() => {
    if (!isLoginModalOpen) {
      return;
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown, isLoginModalOpen]);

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
        <Modal.Container size="md" placement="center">
          <Modal.Dialog className="w-full max-w-md bg-linear-to-bl from-black to-dark">
            <Modal.CloseTrigger />
            <Modal.Header className="items-center justify-center pr-10">
              <div className="flex items-center justify-center gap-2 text-center">
                <SiRoblox className="h-6 w-6 text-accent" />
                <Modal.Heading className="text-lg font-bold text-white">
                  {t("TITLE")}
                </Modal.Heading>
              </div>
            </Modal.Header>

            <Modal.Body className="flex flex-1 flex-col gap-3">
              {step === "username" ? (
                <UsernameStep
                  onChange={(next) => {
                    setUsername(next);
                    setDisplayedError(null);
                  }}
                  onSubmit={handleUsernameSubmit}
                  username={username}
                />
              ) : null}

              {step === "confirm-identity" && userIdentity ? (
                <ConfirmIdentityStep
                  identity={userIdentity}
                  onViewProfile={() => openProfile(userIdentity.userId)}
                />
              ) : null}

              {step === "method" ? (
                <MethodStep
                  isFriendRequestPending={isFriendChallengeLoading}
                  isPassphrasePending={isPassphraseLoading}
                  onChooseBio={chooseBio}
                  onChooseFriendRequests={chooseFriendRequests}
                />
              ) : null}

              {step === "passphrase" ? (
                <PassphraseStep
                  hasCopied={copiedToClipboard}
                  isRefreshing={refreshingPassphrase}
                  onCopy={copyPassphraseToClipboard}
                  onOpenProfile={() => openProfile(userIdentity?.userId)}
                  onRefresh={refreshPassphrase}
                  passphrase={passphrase}
                />
              ) : null}

              {step === "friend-requests" ? (
                <FriendRequestsStep
                  bots={friendChallengeBots ?? []}
                  isRefreshing={refreshingBots}
                  onAdd={openProfile}
                  onRefresh={refreshBots}
                  received={friendRequestsReceived}
                />
              ) : null}

              {displayedError ? (
                <p className="mt-2 px-1 text-sm text-accent">
                  {displayedError}
                </p>
              ) : null}
            </Modal.Body>

            <Modal.Footer className="flex flex-col gap-2">
              {step === "username" ? (
                <Button
                  fullWidth
                  className="h-10 rounded-[12px] border border-accent bg-btn-grad font-semibold text-white"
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
                    isDisabled={userIdentity?.isImpersonator}
                    onPress={() => setStep("method")}
                  >
                    <span>{t("YES_ITS_ME")}</span>
                  </Button>
                  <Button
                    fullWidth
                    className="h-10 rounded-[12px] text-white/80"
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

              {step === "method" ? (
                <Button
                  fullWidth
                  className="h-10 rounded-[12px] text-white/80"
                  variant="tertiary"
                  onPress={() => setStep("confirm-identity")}
                >
                  <span>{t("BACK")}</span>
                </Button>
              ) : null}

              {step === "passphrase" || step === "friend-requests" ? (
                <div className="flex w-full flex-col gap-2">
                  <Button
                    fullWidth
                    className="h-10 rounded-[12px] border border-roblox bg-btn-grad font-semibold text-white"
                    isPending={isLoading}
                    onPress={() =>
                      handleVerifyLogin(
                        step === "passphrase"
                          ? LoginMethod.Passphrase
                          : LoginMethod.FriendRequest,
                      )
                    }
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
                    className="h-10 rounded-[12px] text-white/80"
                    variant="tertiary"
                    onPress={() => setStep("method")}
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
