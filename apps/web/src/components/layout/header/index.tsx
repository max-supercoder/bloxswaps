/* eslint-disable @next/next/no-img-element */
"use client";

import { addToast, Button, cn, useDisclosure } from "@heroui/react";
import { XIcon } from "@phosphor-icons/react";
import type { AuthUser } from "@web/src/@types/auth";
import HamburgerMenu from "@web/src/components/ui/icons/svgs/menu.svg";
import ModalContainer from "@web/src/components/ui/modals/ModalContainer";
import { useIsMobile } from "@web/src/hooks/useDeviceType";
import { usePathname } from "@web/src/i18n/navigation";
import { useAuthStore } from "@web/src/stores/auth";
import { useReferralStore } from "@web/src/stores/referral";
import { isAxiosError } from "axios";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef } from "react";
import CodeRedemptionModal from "../../ui/modals/CodeRedemptionModal";
import Balance from "./Balance";
import DiscordChip from "./DiscordChip";
import MobileLanguageDropdown from "./mobile/MobileLanguageDropdown";
import MobileNav from "./mobile/MobileNav";
import MobileUserSection from "./mobile/MobileUserSection";
import Navigation from "./Navigation";
import UserSection from "./UserSection";

const MobileLogo = dynamic(() => import("./mobile/MobileLogo"), {
  ssr: false,
});

const LanguageDropdown = dynamic(() => import("./LanguageDropdown").then((mod) => mod.default), {
  ssr: false,
});

interface HeaderProps {
  user?: AuthUser;
  siteBalance: number;
}

export default function Header({ user, siteBalance }: HeaderProps): React.ReactNode {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const pathname = usePathname();
  const t = useTranslations();

  const {
    user: userStore,
    isAuthenticated,
    setUser,
    setInitialized,
    openLoginModal,
    siteBalance: siteBalanceStore,
    setSiteBalance,
  } = useAuthStore();

  const balance = useMemo(() => siteBalance || siteBalanceStore, [siteBalanceStore, siteBalance]);

  const isMobile = useIsMobile();

  const {
    isModalOpen: isReferralModalOpen,
    code,
    closeModal: closeReferralModal,
    setCode: setReferralCode,
    submitCode: submitReferralCode,
  } = useReferralStore();

  // Hydrate auth store from header to keep global animations relying on store state,
  // while still rendering HTML via props.
  const hydratedRef = useRef(false);
  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    if (user) {
      setUser(user);
      setInitialized(true);
    }
  }, [user, setUser, setInitialized]);

  console.log({ siteBalance });

  useEffect(() => setSiteBalance(siteBalance), [siteBalance]);

  // Check if we're on the trade page - use simplified check since all paths use the same structure now
  const isTradePage = pathname.includes("/trade");

  const handleDrawerClose = useCallback(() => {
    onClose();
  }, [onClose]);

  const effectiveUser: AuthUser | null = userStore ?? user ?? null;

  const handleSubmitReferralCode = async () => {
    try {
      await submitReferralCode();
      closeReferralModal();
      addToast({
        title: t("REFERRAL.SUCCESS.TITLE"),
        description: t("REFERRAL.SUCCESS.DESCRIPTION"),
        color: "success",
      });
    } catch (error) {
      if (isAxiosError(error)) {
        const errorMessage = Array.isArray(error.response?.data.message)
          ? error.response?.data.message.join("\n")
          : error.response?.data.message;
        addToast({
          title: t("REFERRAL.ERROR.TITLE"),
          description: errorMessage,
          color: "danger",
        });
      } else {
        addToast({
          title: t("REFERRAL.ERROR.TITLE"),
          description: t("REFERRAL.ERROR.DESCRIPTION"),
          color: "danger",
        });
      }
    }
  };

  return (
    <>
      <header
        className="w-full fixed top-0 left-0 z-50"
        style={{
          transition: "max-width 0.3s ease-in-out",
        }}
      >
        <div
          className={cn(
            "h-16 fixed top-0 z-40 w-full flex items-center backdrop-blur-md",
            !isTradePage && "border-b border-[#EA384D]/10",
          )}
          style={{
            transition: "background-color 0.3s ease-in-out",
          }}
        >
          <div className="w-full max-md:h-16 p-4 flex xl:space-x-0 items-center mx-auto justify-between gap-2 lg:px-4 xl:px-5 max-w-full">
            <div className="h-full items-center justify-start gap-8 xl:gap-12 flex">
              <MobileLogo showSiteName={isMobile ? false : true} />
              <div className="hidden lg:flex items-center justify-start">
                <Navigation
                  // if the user passed from the server or the store is hydrated, show the free godly button
                  hasAppliedCode={!!user?.appliedCode || !!userStore?.appliedCode}
                  onDrawerClose={handleDrawerClose}
                />
              </div>
            </div>

            {/* Center balance for mobile view */}
            <div className="flex-1 flex lg:hidden items-center justify-center">
              {isAuthenticated && <Balance balance={siteBalance} />}
            </div>

            <div className="flex items-center gap-4">
              <div className="hidden lg:flex items-center gap-2">
                <DiscordChip />
                <LanguageDropdown />
                {effectiveUser ? (
                  <UserSection user={effectiveUser} balance={balance} />
                ) : (
                  <Button
                    aria-label={t("HEADER.START_TRADING")}
                    className="px-[18px] py-[11px] bg-btn-grad border-roblox border rounded-md shadow justify-center items-center gap-[9px] inline-flex"
                    onPress={openLoginModal}
                  >
                    <p className="text-white text-sm font-semibold">{t("HEADER.START_TRADING")}</p>
                  </Button>
                )}
              </div>

              <button
                aria-label={t("COMMON.MENU")}
                className="min-w-0! w-fit h-fit p-0 lg:hidden block"
                onClick={onOpen}
                type="button"
              >
                <Image
                  alt={t("COMMON.MENU")}
                  className="object-cover min-h-6 min-w-6"
                  src={HamburgerMenu}
                />
              </button>
            </div>
          </div>
        </div>
      </header>

      <ModalContainer
        backdrop="opaque"
        classNames={{
          base: "!my-0 !mx-0 bg-gradient rounded-t-none rounded-b-2xl bg-gradient-to-b from-black to-black",
          wrapper: "items-start sm:items-start",
        }}
        hideCloseButton={true}
        isDrawerOpened={isOpen}
        onClose={onClose}
        onOpenChange={onOpen}
      >
        <div className="flex w-full justify-between items-center p-4 border-b border-[#161A26] ">
          <MobileLogo />

          <div className="flex items-center justify-center gap-3">
            {isAuthenticated && <Balance balance={Number(balance)} />}
            <Button
              isIconOnly
              aria-label={t("COMMON.CLOSE")}
              className="block min-w-0! w-fit h-fit p-2"
              onPress={onClose}
            >
              <XIcon className="w-[16.67px] h-[16.67px]" />
            </Button>
          </div>
        </div>
        <div className="flex flex-col items-start justify-start gap-3 p-3 lg:hidden">
          <MobileUserSection />
          <MobileNav hasAppliedCode={!!user?.appliedCode} onDrawerClose={handleDrawerClose} />
          <MobileLanguageDropdown />
        </div>
      </ModalContainer>

      <CodeRedemptionModal
        code={code}
        isOpen={isReferralModalOpen}
        onClose={closeReferralModal}
        onCodeChange={setReferralCode}
        onSubmit={handleSubmitReferralCode}
      />
    </>
  );
}
