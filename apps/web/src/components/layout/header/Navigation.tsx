"use client";

import { cn, Divider } from "@heroui/react";
import { Header as NavigationData, type NavigationItem } from "@web/data/Navigation";
import HeaderLink from "@web/src/components/layout/header/HeaderLink";
import { useGetAppliedAffiliateCode } from "@web/src/hooks/user/useAffiliateQueries";
import { usePathname } from "@web/src/i18n/navigation";
import { useAuthStore } from "@web/src/stores/auth";
import { useReferralStore } from "@web/src/stores/referral";
import { motion } from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import React, { useCallback, useMemo } from "react";

interface Props {
  onDrawerClose?: () => void;
}

export default function Navigation({ onDrawerClose }: Props) {
  const pathname = usePathname();
  const t = useTranslations();
  const locale = useLocale();
  const { openModal: onCodeModalOpen } = useReferralStore();
  const { isAuthenticated, isLoading, openLoginModal } = useAuthStore();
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

  return (
    <div className="flex flex-col h-full w-full items-start gap-1 xl:gap-3 text-sm font-medium leading-5 tracking-wider text-white lg:flex-row lg:items-center">
      {baseNavigationItems.map((item: NavigationItem, index: number) => (
        <React.Fragment
          key={`Fragment-${index}-${item.kind}-${item.kind === "link" ? item.path : ""}`}
        >
          <motion.div
            key={`Link-${index}-${item.kind}-${item.kind === "link" ? item.path : ""}`}
            animate={{ opacity: 1, x: 0 }}
            className={cn(
              "relative h-fit",
              item.icon === null
                ? "inline-flex md:hidden"
                : "flex items-start justify-start lg:justify-center lg:items-center",
            )}
            initial={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3, delay: index * 0.1 }}
          >
            <HeaderLink item={item} onDrawerClose={onDrawerClose} />
          </motion.div>
          {index !== baseNavigationItems.length - 1 && (
            <Divider
              key={`Divider-${index}-${item.kind}-${item.kind === "link" ? item.path : ""}`}
              className="w-full lg:hidden"
            />
          )}
        </React.Fragment>
      ))}
    </div>
  );
}
