"use client";

import {
  Navbar,
  NavbarBrand,
  NavbarContent,
  NavbarItem,
  NavbarMenu,
  NavbarMenuItem,
  NavbarMenuToggle,
  addToast,
  cn,
} from "@heroui/react";
import { usePathname } from "@web/src/i18n/navigation";
import { useAuthStore } from "@web/src/stores/auth";
import { useReferralStore } from "@web/src/stores/referral";
import { isAxiosError } from "axios";
import { useLocale, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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

type HeaderMode = "compact" | "expanded";

const TRADE_SEGMENT = "trade-mm2";

const resolveHeaderMode = (pathname: string, locale: string): HeaderMode => {
  const [normalizedPathname = ""] = pathname.split("?");
  const segments = normalizedPathname.split("/").filter(Boolean);
  const routeStartIndex = segments[0] === locale ? 1 : 0;
  return segments[routeStartIndex] === TRADE_SEGMENT ? "expanded" : "compact";
};

export default function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [animateNavItems, setAnimateNavItems] = useState(false);

  const pathname = usePathname();
  const locale = useLocale();
  const t = useTranslations();

  const { isAuthenticated, initializeUser } = useAuthStore();

  useEffect(() => {
    initializeUser();
  }, [initializeUser]);

  const headerMode = useMemo(() => resolveHeaderMode(pathname, locale), [pathname, locale]);
  const isExpanded = headerMode === "expanded";
  const previousModeRef = useRef<HeaderMode | null>(null);

  const {
    isModalOpen: isReferralModalOpen,
    code,
    closeModal: closeReferralModal,
    setCode: setReferralCode,
    submitCode: submitReferralCode,
  } = useReferralStore();

  useEffect(() => {
    if (!pathname) {
      return;
    }
    setIsMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const previousMode = previousModeRef.current;
    const shouldAnimate = previousMode === "compact" && headerMode === "expanded";

    previousModeRef.current = headerMode;

    if (!shouldAnimate) {
      setAnimateNavItems(false);
      return;
    }

    setAnimateNavItems(true);

    const timeoutId = window.setTimeout(() => {
      setAnimateNavItems(false);
    }, 420);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [headerMode]);

  const handleMenuClose = useCallback(() => {
    setIsMenuOpen(false);
  }, []);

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
      <Navbar
        className={cn("h-full transition-all duration-300 ease-out")}
        classNames={{
          base: cn(
            "bg-transparent backdrop-blur-none shadow-none backdrop-saturate-100 absolute top-0 w-full !h-16 z-50 transition-all duration-300 ease-out px-8",
            isExpanded ? "xl:translate-y-2" : "sm:px-16 xl:px-56 2xl:px-72 xl:translate-y-8",
          ),
          wrapper: cn("h-20 max-w-full px-0 py-4"),
          toggle: "text-white",
          toggleIcon: "text-white",
        }}
        isMenuOpen={isMenuOpen}
        onMenuOpenChange={setIsMenuOpen}
      >
        <NavbarContent className="lg:hidden" justify="start">
          <NavbarBrand className="m-0">
            <MobileLogo showSiteName={false} />
          </NavbarBrand>
        </NavbarContent>

        <NavbarContent className="flex-1 lg:hidden" justify="center">
          {isAuthenticated && <Balance />}
        </NavbarContent>

        <NavbarContent className="lg:hidden" justify="end">
          <NavbarMenuToggle aria-label={isMenuOpen ? t("COMMON.CLOSE") : t("COMMON.MENU")} />
        </NavbarContent>

        <NavbarContent className="hidden lg:flex items-center gap-6 xl:gap-8" justify="start">
          <NavbarBrand className="m-0">
            <MobileLogo />
          </NavbarBrand>
        </NavbarContent>

        <NavbarContent
          className="hidden lg:flex items-center justify-center! gap-6 xl:gap-8"
          justify="start"
        >
          <Navigation
            animateItems={animateNavItems}
            mode={headerMode}
            onDrawerClose={handleMenuClose}
          />
        </NavbarContent>

        <NavbarContent className="hidden lg:flex items-center gap-2" justify="end">
          {isExpanded && (
            <NavbarItem>
              <DiscordChip />
            </NavbarItem>
          )}
          <NavbarItem>
            <LanguageDropdown />
          </NavbarItem>
          <NavbarItem>
            <UserSection />
          </NavbarItem>
        </NavbarContent>

        <NavbarMenu className="flex flex-col items-start justify-start gap-3 bg-black pt-4 lg:hidden">
          <NavbarMenuItem className="w-full">
            <MobileUserSection />
          </NavbarMenuItem>
          <NavbarMenuItem className="w-full">
            <MobileNav onDrawerClose={handleMenuClose} />
          </NavbarMenuItem>
          <NavbarMenuItem className="w-full">
            <MobileLanguageDropdown />
          </NavbarMenuItem>
        </NavbarMenu>
      </Navbar>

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
