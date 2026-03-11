"use client";

import {
  addToast,
  cn,
  Navbar,
  NavbarBrand,
  NavbarContent,
  NavbarItem,
  NavbarMenu,
  NavbarMenuItem,
  NavbarMenuToggle,
} from "@heroui/react";
import { usePathname } from "@web/src/i18n/navigation";
import { useAuthStore } from "@web/src/stores/auth";
import { useReferralStore } from "@web/src/stores/referral";
import { isAxiosError } from "axios";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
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

const LanguageDropdown = dynamic(
  () => import("./LanguageDropdown").then((mod) => mod.default),
  {
    ssr: false,
  },
);

type HeaderMode = "compact" | "expanded";

const EXPANDED_SEGMENTS = ["trade-mm2", "admin", "values"];

const resolveHeaderMode = (pathname: string, locale: string): HeaderMode => {
  const [normalizedPathname = ""] = pathname.split("?");
  const segments = normalizedPathname.split("/").filter(Boolean);
  const routeStartIndex = segments[0] === locale ? 1 : 0;
  return segments[routeStartIndex] &&
    EXPANDED_SEGMENTS.includes(segments[routeStartIndex])
    ? "expanded"
    : "compact";
};

const isAdminPath = (pathname: string, locale: string): boolean => {
  const [normalizedPathname = ""] = pathname.split("?");
  const segments = normalizedPathname.split("/").filter(Boolean);
  const routeStartIndex = segments[0] === locale ? 1 : 0;
  return segments[routeStartIndex] === "admin";
};

export default function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const pathname = usePathname();
  const locale = useLocale();
  const t = useTranslations();

  const { isAuthenticated, initializeUser } = useAuthStore();

  useEffect(() => {
    initializeUser();
  }, [initializeUser]);

  const headerMode = useMemo(
    () => resolveHeaderMode(pathname, locale),
    [pathname, locale],
  );
  const isExpanded = headerMode === "expanded";
  const isAdminPanel = useMemo(
    () => isAdminPath(pathname, locale),
    [pathname, locale],
  );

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

  const handleMenuClose = useCallback(() => {
    setIsMenuOpen(false);
  }, []);

  const handleScrollPositionChange = useCallback((scrollY: number) => {
    setIsScrolled((prev) => {
      const next = scrollY > 8;
      return prev === next ? prev : next;
    });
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
        position="static"
        shouldHideOnScroll={!isAdminPanel}
        className={cn("h-full transition-all duration-300 ease-out")}
        classNames={{
          base: cn(
            "shadow-none backdrop-saturate-100 fixed top-0 inset-x-0 w-full !h-16 z-50 transition-all duration-300 ease-out px-8 md:px-4",
            isScrolled
              ? "bg-black/45 backdrop-blur-md supports-[backdrop-filter]:bg-black/35"
              : "bg-transparent backdrop-blur-none",
            !isExpanded && "sm:px-16 xl:px-56 2xl:px-72",
          ),
          wrapper: cn("h-20 max-w-full px-0 py-4"),
          toggle: "text-white",
          toggleIcon: "text-white",
        }}
        isMenuOpen={isMenuOpen}
        onMenuOpenChange={setIsMenuOpen}
        onScrollPositionChange={handleScrollPositionChange}
      >
        <NavbarContent className="xl:hidden" justify="start">
          <NavbarBrand className="m-0">
            <MobileLogo showSiteName={false} />
          </NavbarBrand>
        </NavbarContent>

        <NavbarContent className="flex-1 lg:hidden" justify="center">
          {isAuthenticated && <Balance />}
        </NavbarContent>

        <NavbarContent className="xl:hidden" justify="end">
          <NavbarMenuToggle
            aria-label={isMenuOpen ? t("COMMON.CLOSE") : t("COMMON.MENU")}
          />
        </NavbarContent>

        <NavbarContent
          className="hidden xl:flex items-center gap-6 xl:gap-2"
          justify="start"
        >
          <NavbarBrand className="mr-4 grow-0 shrink-0 basis-auto w-max">
            <MobileLogo />
          </NavbarBrand>
          <Navigation mode={headerMode} onDrawerClose={handleMenuClose} />
        </NavbarContent>

        <NavbarContent
          className="hidden xl:flex items-center gap-2"
          justify="end"
        >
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

        <NavbarMenu className="flex flex-col items-start justify-start gap-3 bg-black h-[calc(100dvh-var(--navbar-height))]! pt-4 xl:hidden">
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
