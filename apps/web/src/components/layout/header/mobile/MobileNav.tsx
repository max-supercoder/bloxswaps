"use client";

import { Button, cn } from "@heroui/react";
import { ShieldIcon } from "@phosphor-icons/react";
import {
  Header as NavigationData,
  type NavigationItem,
} from "@web/data/Navigation";
import { Link, usePathname } from "@web/src/i18n/navigation";
import { useAuthStore } from "@web/src/stores/auth";
import { useReferralStore } from "@web/src/stores/referral";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";

interface Props {
  onDrawerClose: () => void;
}

export default function MobileNav({ onDrawerClose }: Props) {
  const pathname = usePathname();
  const t = useTranslations();
  const locale = useLocale();
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isLoading = useAuthStore((s) => s.isLoading);
  const openLoginModal = useAuthStore((s) => s.openLoginModal);
  const { openModal: onCodeModalOpen } = useReferralStore();

  const freeGodlyOnClick = useCallback(() => {
    if (isAuthenticated && !isLoading) {
      onCodeModalOpen();
    } else {
      openLoginModal();
    }
  }, [isAuthenticated, isLoading, onCodeModalOpen, openLoginModal]);

  const baseNavigationItems = useMemo(
    () =>
      NavigationData(
        pathname,
        freeGodlyOnClick,
        !!user?.appliedCode,
        t,
        locale,
      ),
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

      const tradeIndex = items.findIndex(
        (item) => item.name === t("COMMON.TRADE"),
      );
      if (tradeIndex !== -1) {
        items.splice(tradeIndex + 1, 0, adminNavItem);
      } else {
        items.push(adminNavItem);
      }
    }
    return items;
  }, [baseNavigationItems, user, pathname, t]);

  return (
    <div className="w-full">
      <p className="mb-2 px-1 text-[11px] uppercase tracking-[0.14em] text-white/45">
        {t("COMMON.NAVIGATION")}
      </p>

      <div className="rounded-xl border border-white/10 bg-[#0A0E17]/80 p-1.5">
        <div className="flex flex-col gap-1">
          {navigationItems.flatMap((item: NavigationItem) => {
            if (item.kind === "dropdown") {
              return item.children.map((child) => (
                <NavLink
                  key={`nav-dropdown-${String(child.path)}`}
                  item={child}
                  onDrawerClose={onDrawerClose}
                />
              ));
            }
            return (
              <NavLink
                key={`nav-${item.kind === "link" ? item.path : item.name}`}
                item={item}
                onDrawerClose={onDrawerClose}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface NavLinkProps {
  item: NavigationItem;
  onDrawerClose: () => void;
}

function NavLink({ item, onDrawerClose }: NavLinkProps) {
  if (item.kind === "action") {
    return (
      <Button
        className={cn(
          "w-full justify-start rounded-md px-3 py-2.5 transition-colors",
          "text-white/85 hover:bg-white/5 hover:text-white",
        )}
        variant="ghost"
        onPress={() => {
          item.onClick();
          onDrawerClose();
        }}
      >
        <span className="inline-flex items-center gap-2.5">
          <span className="text-base text-white/65">{item.icon}</span>
          <span className="text-sm font-medium">{item.name}</span>
        </span>
      </Button>
    );
  }

  if (item.kind === "link") {
    const isAdminLink = item.name === "Admin Panel" || item.path === "/admin";

    return (
      <Link
        aria-current={item.isActive ? "page" : undefined}
        className={cn(
          "inline-flex w-full items-center gap-2.5 rounded-md px-3 py-2.5 transition-colors",
          item.isActive
            ? "font-semibold text-white"
            : isAdminLink
              ? "font-medium text-amber-300/90 hover:text-amber-300"
              : "font-medium text-white/85 hover:text-white",
        )}
        href={item.path}
        prefetch={item.path === "/trade-mm2"}
        onClick={onDrawerClose}
      >
        <span
          className={cn(
            "text-base",
            item.isActive ? "text-white" : "text-white/65",
          )}
        >
          {item.icon}
        </span>
        <span className="text-sm font-medium">{item.name}</span>
      </Link>
    );
  }

  return null;
}
