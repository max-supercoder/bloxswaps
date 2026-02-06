"use client";

import { ShieldIcon } from "@phosphor-icons/react";
import { Header as NavigationData, type NavigationItem } from "@web/data/Navigation";
import { Link, usePathname } from "@web/src/i18n/navigation";
import { useAuthStore } from "@web/src/stores/auth";
import { useReferralStore } from "@web/src/stores/referral";
import { AnimatePresence, motion } from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import DiscordChip from "../DiscordChip";

interface Props {
  onDrawerClose: () => void;
}

export default function MobileNav({ onDrawerClose }: Props) {
  const pathname = usePathname();
  const t = useTranslations();
  const locale = useLocale();
  const { user, isAuthenticated, isLoading, openLoginModal, isInitialized } = useAuthStore();
  const { openModal: onCodeModalOpen } = useReferralStore();

  const freeGodlyOnClick = useCallback(() => {
    if (isAuthenticated && !isLoading) {
      onCodeModalOpen();
    } else {
      openLoginModal();
    }
  }, [isAuthenticated, isLoading, onCodeModalOpen, openLoginModal]);

  const baseNavigationItems = useMemo(
    () => NavigationData(pathname, freeGodlyOnClick, !!user?.appliedCode, t, locale),
    [pathname, freeGodlyOnClick, user?.appliedCode, t, locale],
  );

  const navigationItems = useMemo(() => {
    const items = [...baseNavigationItems];
    if (user?.roles?.length) {
      const adminNavItem = {
        name: "Admin Panel",
        path: "/admin",
        icon: <ShieldIcon className="h-4 w-4" />,
        isActive: pathname.startsWith("/admin"),
        perms: 1,
        kind: "link",
      } as const satisfies NavigationItem;

      const tradeIndex = items.findIndex((item) => item.name === t("COMMON.TRADE"));
      if (tradeIndex !== -1) {
        items.splice(tradeIndex + 1, 0, adminNavItem);
      } else {
        items.push(adminNavItem);
      }
    }
    return items;
  }, [baseNavigationItems, user, pathname, t]);

  if (isLoading || !isInitialized) return;

  return (
    <div className="w-full">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-white font-semibold text-lg">{t("COMMON.NAVIGATION")}</h2>
        <DiscordChip />
      </div>

      <div className="bg-linear-to-r from-[#1A1D26]/70 to-[#1A1D26]/20 rounded-xl backdrop-blur-sm border border-accent/10 p-2">
        <AnimatePresence initial={false}>
          <div className="grid grid-cols-1 gap-1">
            {navigationItems.map((item: NavigationItem, index: number) => (
              <motion.div
                key={`nav-${item.kind === "link" ? item.path : item.name}-${index}`}
                animate={{ opacity: 1, y: 0 }}
                className="w-full"
                exit={{ opacity: 0, y: 10 }}
                initial={{ opacity: 0, y: -5 }}
                transition={{
                  duration: 0.2,
                  delay: index * 0.05,
                  ease: "easeOut",
                }}
              >
                <NavLink item={item} onDrawerClose={onDrawerClose} />
              </motion.div>
            ))}
          </div>
        </AnimatePresence>
      </div>
    </div>
  );
}

interface NavLinkProps {
  item: NavigationItem;
  onDrawerClose: () => void;
}

function NavLink({ item, onDrawerClose }: NavLinkProps) {
  const isAdminLink = item.name === "Admin Panel";

  if (item.kind === "action") {
    return (
      <button
        className={`
          w-full flex items-center gap-3 p-3 rounded-lg transition-all duration-300 cursor-pointer
          hover:bg-[#1A1D26]/50 border-l-2 border-transparent hover:border-accent/30
        `}
        onClick={item.onClick}
        type="button"
      >
        <div className="relative flex items-center justify-center">
          <div
            className={`
            h-5 w-5 transition-all duration-300 text-white/80 group-hover:text-white
          `}
          >
            {item.icon}
          </div>
        </div>
        <span
          className={`
          text-sm font-medium transition-all duration-300 text-white/80
        `}
        >
          {item.name}
        </span>
      </button>
    );
  }

  if (item.kind === "link") {
    return (
      <Link
        className={`
        w-full flex items-center gap-3 p-3 rounded-lg transition-all duration-300 group
        ${
          item.isActive
            ? "bg-linear-to-r from-accent/10 to-transparent border-l-2 border-accent"
            : "hover:bg-[#1A1D26]/50 border-l-2 border-transparent hover:border-accent/30"
        }
      `}
        href={item.path}
        prefetch={item.path === "/trade-mm2"}
        onClick={onDrawerClose}
      >
        <div className="relative flex items-center justify-center">
          <div
            className={`
          h-auto w-auto transition-all duration-300
          ${
            item.isActive
              ? "text-accent"
              : isAdminLink
                ? "text-amber-400 group-hover:text-amber-300"
                : "text-white/80 group-hover:text-white"
          }
        `}
          >
            {item.icon}
          </div>

          {item.isActive && (
            <div className="absolute -inset-1 blur-md bg-accent/10 rounded-full -z-10" />
          )}
        </div>

        <span
          className={`
        text-sm font-medium transition-all duration-300
        ${
          item.isActive
            ? "text-accent"
            : isAdminLink
              ? "text-amber-400 group-hover:text-amber-300"
              : "text-white/80 group-hover:text-white/90"
        }
      `}
        >
          {item.name}
        </span>
      </Link>
    );
  }
}
