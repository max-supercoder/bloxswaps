"use client";

import { Button, cn, Drawer, toast } from "@heroui/react";
import { ListIcon, XIcon } from "@phosphor-icons/react";
import { usePathname } from "@web/src/i18n/navigation";
import { useAuthStore } from "@web/src/stores/auth";
import { useReferralStore } from "@web/src/stores/referral";
import { isAxiosError } from "axios";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import CodeRedemptionModal from "../../ui/modals/CodeRedemptionModal";
import Balance from "./Balance";
import DiscordChip from "./DiscordChip";
import MobileLanguageDropdown from "./mobile/MobileLanguageDropdown";
import MobileLogo from "./mobile/MobileLogo";
import MobileNav from "./mobile/MobileNav";
import MobileUserSection from "./mobile/MobileUserSection";
import Navigation from "./Navigation";
import UserSection from "./UserSection";

const LanguageDropdown = dynamic(
  () => import("./LanguageDropdown").then((mod) => mod.default),
  {
    ssr: false,
  },
);

type HeaderMode = "compact" | "expanded";

const EXPANDED_SEGMENTS = ["trade-mm2", "admin", "values"];

const HEADER_HEIGHT = "4rem";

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

export default function SiteHeader() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isHeaderHidden, setIsHeaderHidden] = useState(false);
  const lastScrollYRef = useRef(0);

  const pathname = usePathname();
  const locale = useLocale();
  const t = useTranslations();

  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const initializeUser = useAuthStore((s) => s.initializeUser);

  useEffect(() => {
    initializeUser();
  }, [initializeUser]);

  const headerMode = resolveHeaderMode(pathname, locale);
  const isExpanded = headerMode === "expanded";
  const isAdminPanel = isAdminPath(pathname, locale);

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
    const handleScroll = () => {
      const currentScrollY = window.scrollY;

      setIsScrolled(currentScrollY > 8);

      if (isAdminPanel) {
        setIsHeaderHidden(false);
        lastScrollYRef.current = currentScrollY;
        return;
      }

      setIsHeaderHidden(
        currentScrollY > lastScrollYRef.current && currentScrollY > 64,
      );
      lastScrollYRef.current = currentScrollY;
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => window.removeEventListener("scroll", handleScroll);
  }, [isAdminPanel]);

  // Publish the header's occupied space so sticky elements can anchor to
  // --header-offset instead of subscribing to this component's state.
  useEffect(() => {
    document.documentElement.style.setProperty(
      "--header-offset",
      isHeaderHidden ? "0px" : HEADER_HEIGHT,
    );
  }, [isHeaderHidden]);

  const handleMenuClose = () => {
    setIsMenuOpen(false);
  };

  const handleSubmitReferralCode = async () => {
    try {
      await submitReferralCode();
      closeReferralModal();
      toast.success(t("REFERRAL.SUCCESS.TITLE"), {
        description: t("REFERRAL.SUCCESS.DESCRIPTION"),
      });
    } catch (error) {
      if (isAxiosError(error)) {
        const errorMessage = Array.isArray(error.response?.data.message)
          ? error.response?.data.message.join("\n")
          : error.response?.data.message;
        toast.danger(t("REFERRAL.ERROR.TITLE"), {
          description: errorMessage,
        });
      } else {
        toast.danger(t("REFERRAL.ERROR.TITLE"), {
          description: t("REFERRAL.ERROR.DESCRIPTION"),
        });
      }
    }
  };

  return (
    <>
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-50 transition-transform duration-300 ease-out",
          isHeaderHidden ? "-translate-y-full" : "translate-y-0",
        )}
      >
        <div
          className={cn(
            "w-full px-4 md:px-8 transition-[padding] duration-300 ease-out",
            isScrolled
              ? "bg-black/45 backdrop-blur-md supports-[backdrop-filter]:bg-black/35"
              : "bg-transparent backdrop-blur-none",
            !isExpanded && "sm:px-16 xl:px-56 2xl:px-72",
          )}
        >
          <div className="mx-auto flex h-16 max-w-full items-center gap-4 py-3">
            <div className="flex items-center xl:hidden">
              <MobileLogo showSiteName={false} />
            </div>

            <div className="flex flex-1 items-center justify-center xl:hidden">
              {isAuthenticated ? <Balance /> : null}
            </div>

            <div className="flex items-center xl:hidden">
              <Button
                isIconOnly
                aria-expanded={isMenuOpen}
                aria-label={isMenuOpen ? t("COMMON.CLOSE") : t("COMMON.MENU")}
                className="h-10 w-10 rounded-md text-white transition-colors hover:bg-white/5"
                variant="ghost"
                onPress={() => setIsMenuOpen((prev) => !prev)}
              >
                {isMenuOpen ? <XIcon size={20} /> : <ListIcon size={20} />}
              </Button>
            </div>

            <div className="hidden items-center gap-6 xl:flex xl:gap-2">
              <div className="mr-4 shrink-0">
                <MobileLogo />
              </div>
              <ul className="flex items-center gap-2">
                <Navigation mode={headerMode} onDrawerClose={handleMenuClose} />
              </ul>
            </div>

            <div className="hidden flex-1 items-center justify-end gap-2 xl:flex">
              {isExpanded ? <DiscordChip /> : null}
              <LanguageDropdown />
              <UserSection />
            </div>
          </div>
        </div>
      </header>

      <Drawer.Backdrop
        isOpen={isMenuOpen}
        onOpenChange={setIsMenuOpen}
        variant="transparent"
        className="xl:hidden"
      >
        <Drawer.Content placement="top">
          <Drawer.Dialog className="mt-16 border-t border-white/8 bg-black">
            <Drawer.Body className="px-4 py-4">
              <div className="flex flex-col gap-3">
                <MobileUserSection />
                <MobileNav onDrawerClose={handleMenuClose} />
                <MobileLanguageDropdown />
              </div>
            </Drawer.Body>
          </Drawer.Dialog>
        </Drawer.Content>
      </Drawer.Backdrop>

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
