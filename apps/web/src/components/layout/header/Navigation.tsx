"use client";

import { Button, cn, Dropdown } from "@heroui/react";
import { CaretDownIcon } from "@phosphor-icons/react";
import {
  type NavDropdownItem,
  Header as NavigationData,
  type NavigationItem,
} from "@web/data/Navigation";
import { useGetAppliedAffiliateCode } from "@web/src/hooks/user/useAffiliateQueries";
import { Link, usePathname } from "@web/src/i18n/navigation";
import { useAuthStore } from "@web/src/stores/auth";
import { useReferralStore } from "@web/src/stores/referral";
import { AnimatePresence, motion, type Variants } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";

interface Props {
  onDrawerClose?: () => void;
  mode?: "compact" | "expanded";
}

const itemVariants: Variants = {
  hidden: { opacity: 0, y: -20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.22, ease: "easeIn" },
  },
  exit: {
    opacity: 0,
    y: -20,
    transition: { duration: 0.16, ease: "easeIn" },
  },
};

function DropdownNav({
  item,
  onDrawerClose,
}: {
  item: NavDropdownItem;
  onDrawerClose?: () => void;
}) {
  const hasActiveChild = item.children.some((child) => child.isActive);

  return (
    <Dropdown>
      <Button
        className={cn(
          "inline-flex h-9 items-center rounded-md px-3 text-sm font-medium gap-1 cursor-pointer bg-transparent",
          hasActiveChild
            ? "font-semibold text-white"
            : "text-white/80 hover:text-white",
        )}
        variant="ghost"
      >
        {item.icon ? (
          <span className={cn(hasActiveChild ? "text-white" : "text-white/70")}>
            {item.icon}
          </span>
        ) : null}
        {item.name}
        <CaretDownIcon size={14} weight="bold" className="text-white/50" />
      </Button>
      <Dropdown.Popover
        className="rounded-lg border border-white/6 bg-[#0c0f18] p-1"
        placement="bottom start"
      >
        <Dropdown.Menu aria-label={item.name} className="min-w-[180px]">
          {item.children.map((child) => (
            <Dropdown.Item
              key={child.path as string}
              className={cn(
                "rounded-md px-3 py-2 text-sm text-white/80 transition-colors hover:bg-white/5 hover:text-white",
                child.isActive && "font-semibold text-white",
              )}
              href={child.path as string}
              id={child.path as string}
              textValue={child.name}
              onPress={() => onDrawerClose?.()}
            >
              <div className="flex items-center gap-3">
                <span className="text-white/70">{child.icon}</span>
                <span>{child.name}</span>
              </div>
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}

export default function Navigation({
  onDrawerClose,
  mode = "expanded",
}: Props) {
  const pathname = usePathname();
  const t = useTranslations();
  const locale = useLocale();
  const { openModal: onCodeModalOpen } = useReferralStore();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isLoading = useAuthStore((s) => s.isLoading);
  const openLoginModal = useAuthStore((s) => s.openLoginModal);
  const code = useGetAppliedAffiliateCode();

  const freeGodlyOnClick = useCallback(() => {
    if (isAuthenticated && !isLoading) {
      onCodeModalOpen();
    } else {
      openLoginModal();
    }
  }, [isAuthenticated, isLoading, onCodeModalOpen, openLoginModal]);

  const baseNavigationItems = useMemo(
    () => NavigationData(pathname, freeGodlyOnClick, !!code, t, locale),
    [pathname, freeGodlyOnClick, code, t, locale],
  );

  const isHomePage = useMemo(() => {
    const [normalizedPathname = ""] = pathname.split("?");
    const segments = normalizedPathname.split("/").filter(Boolean);
    const routeStartIndex = segments[0] === locale ? 1 : 0;
    return segments[routeStartIndex] == null;
  }, [pathname, locale]);

  const navigationItems = useMemo(() => {
    if (mode === "compact" && isHomePage) {
      return [];
    }

    return baseNavigationItems;
  }, [baseNavigationItems, mode, isHomePage]);

  return (
    <AnimatePresence initial={false}>
      {navigationItems.map((item: NavigationItem, index: number) => {
        const key =
          item.kind === "dropdown"
            ? `dropdown-${item.name}-${index}`
            : `${item.kind}-${item.kind === "link" ? item.path : item.name}-${index}`;

        if (item.kind === "dropdown") {
          return (
            <motion.li
              key={key}
              className="list-none w-fit"
              exit="exit"
              variants={itemVariants}
            >
              <DropdownNav item={item} onDrawerClose={onDrawerClose} />
            </motion.li>
          );
        }

        if (item.kind === "action") {
          return (
            <motion.li
              key={key}
              className="list-none w-fit"
              exit="exit"
              variants={itemVariants}
            >
              <Button
                className={cn(
                  "h-9 min-w-0 rounded-md px-3 text-sm font-medium",
                  "bg-transparent text-white/80 hover:bg-transparent hover:text-white",
                )}
                variant="ghost"
                onPress={() => {
                  item.onClick();
                  onDrawerClose?.();
                }}
              >
                <span className="inline-flex items-center gap-2">
                  <span className="text-base text-white/70">{item.icon}</span>
                  <span>{item.name}</span>
                </span>
              </Button>
            </motion.li>
          );
        }

        return (
          <motion.li
            key={key}
            className="list-none w-max"
            exit="exit"
            variants={itemVariants}
          >
            <Link
              aria-current={item.isActive ? "page" : undefined}
              className={cn(
                "inline-flex h-9 items-center gap-2 rounded-md px-3 text-sm transition-colors",
                item.isActive
                  ? "font-semibold text-white"
                  : "font-medium text-white/80 hover:text-white",
              )}
              href={item.path}
              onClick={() => onDrawerClose?.()}
            >
              <span
                className={cn(
                  "text-base",
                  item.isActive ? "text-white" : "text-white/70",
                )}
              >
                {item.icon}
              </span>
              <span>{item.name}</span>
            </Link>
          </motion.li>
        );
      })}
    </AnimatePresence>
  );
}
