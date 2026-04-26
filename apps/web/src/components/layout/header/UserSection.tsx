"use client";

import { Button, Popover, Separator } from "@heroui/react";
import {
  CaretDownIcon,
  ShieldIcon,
  SignOutIcon,
  UserIcon,
} from "@phosphor-icons/react";
import GlareSweep from "@web/src/components/ui/common/GlareSweep";
import { Link } from "@web/src/i18n/navigation";
import { useAuthStore } from "@web/src/stores/auth";
import { AnimatePresence, motion } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { SiRoblox } from "react-icons/si";
import RobloxAvatar from "../../ui/common/RobloxAvatar";
import Balance from "./Balance";

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      duration: 0.2,
      staggerChildren: 0.05,
      delayChildren: 0.05,
    },
  },
} as const;

const itemVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.15, ease: "easeOut" },
  },
} as const;

export default function UserSection() {
  const {
    logout,
    isLoading: storeLoading,
    openLoginModal,
    isInitialized,
    user,
    avatarUrl,
    _hasHydrated,
  } = useAuthStore();
  const isUserLoading = storeLoading && !user;

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const t = useTranslations("HEADER");
  const locale = useLocale();
  const showRealUsername = Boolean(user?.robloxUsername);
  const handleLogout = async () => {
    try {
      await logout();
      setIsUserMenuOpen(false);
    } catch {}
  };

  const loginButton = (
    <Button
      aria-label={t("START_TRADING")}
      className="relative px-[18px] py-[11px] bg-btn-grad border-roblox border rounded-md shadow justify-center items-center gap-[9px] inline-flex overflow-hidden"
      onPress={openLoginModal}
    >
      <GlareSweep />
      <p className="relative text-white text-sm font-semibold">
        {t("START_TRADING")}
      </p>
    </Button>
  );

  if (!_hasHydrated) return null;
  if (!storeLoading && isInitialized && !user) return loginButton;

  return (
    <div className="flex items-center h-full">
      <AnimatePresence initial={false} mode="wait">
        {isUserLoading ? (
          <motion.div
            key="loading"
            animate={{ opacity: 1 }}
            className="flex items-center h-full w-full"
            exit={{ opacity: 0 }}
            initial={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <div className="flex items-center gap-3">
              <div className="hidden lg:block me-4">
                <div className="w-20 h-8 bg-slate-800/60 rounded-md animate-pulse" />
              </div>

              <div className="w-6 h-6 rounded-full bg-slate-800/60 animate-pulse" />

              <div className="w-24 h-4 bg-slate-800/60 rounded animate-pulse" />
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="content"
            animate={{ opacity: 1 }}
            className="flex items-center h-full w-full"
            exit={{ opacity: 0 }}
            initial={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="flex items-center h-full w-full">
              {!isUserLoading && (
                <div className="hidden lg:block me-4">
                  <Balance />
                </div>
              )}

              <motion.div
                animate="visible"
                className="flex items-center h-full"
                initial="hidden"
                variants={containerVariants}
              >
                <div>
                  <Popover
                    isOpen={isUserMenuOpen}
                    onOpenChange={setIsUserMenuOpen}
                  >
                    <Popover.Trigger>
                      <motion.div
                        className="flex items-center h-full cursor-pointer hover:opacity-90"
                        variants={itemVariants}
                      >
                        <RobloxAvatar
                          alt={user?.robloxUsername || "User avatar"}
                          className="w-6 h-6 my-auto"
                          fallback={
                            !avatarUrl ? (
                              <div className="w-6 h-6 rounded-full bg-surface flex items-center justify-center">
                                <SiRoblox className="h-4 w-4 text-roblox" />
                              </div>
                            ) : (
                              <SiRoblox className="h-4 w-4" />
                            )
                          }
                          src={avatarUrl}
                        />
                        {showRealUsername && user?.robloxUsername && (
                          <span className="text-white text-sm font-medium ms-2">
                            {user.robloxUsername}
                          </span>
                        )}
                        <CaretDownIcon className="h-4 w-4 ms-1" />
                      </motion.div>
                    </Popover.Trigger>
                    <Popover.Content
                      className="z-50 overflow-hidden rounded-xl border border-roblox/20 bg-darkBlue p-2 backdrop-blur-sm shadow-xl"
                      placement="bottom end"
                    >
                      <div className="flex flex-col items-center relative z-10 p-1 w-full">
                        <div className="flex items-center justify-start gap-3 pb-2 w-full">
                          <RobloxAvatar
                            alt={user?.robloxUsername || "User avatar"}
                            className="w-10 h-10"
                            fallback={
                              !avatarUrl ? (
                                <div className="w-10 h-10 rounded-full bg-surface flex items-center justify-center">
                                  <SiRoblox className="h-5 w-5 text-roblox" />
                                </div>
                              ) : (
                                <SiRoblox className="h-5 w-5" />
                              )
                            }
                            src={avatarUrl}
                          />
                          <div className="flex flex-col">
                            <p className="text-white text-sm font-semibold">
                              {user?.robloxDisplayName || user?.robloxUsername}
                            </p>
                            <p className="text-slate-400 text-xs">
                              @{user?.robloxUsername}
                            </p>
                          </div>
                        </div>

                        <Separator className="w-full" />

                        <div className="flex flex-col gap-1 mt-1 w-full">
                          <Link
                            className="flex w-full items-center justify-start gap-2 rounded-md px-3 py-2.5 text-xs text-slate-300 no-underline transition-colors hover:bg-white/5 hover:text-white"
                            href="/profile"
                            locale={locale}
                            onClick={() => setIsUserMenuOpen(false)}
                          >
                            <UserIcon className="h-3.5 w-3.5" />
                            <span>{t("VIEW_ROBLOX_PROFILE")}</span>
                          </Link>

                          {user?.roles?.length ? (
                            <Link
                              className="flex w-full items-center justify-start gap-2 rounded-md px-3 py-2.5 text-xs text-amber-400 no-underline transition-colors hover:bg-white/5 hover:text-amber-300"
                              href="/admin"
                            >
                              <ShieldIcon className="h-3.5 w-3.5" />
                              <span>Admin Panel</span>
                            </Link>
                          ) : null}

                          <Button
                            className="flex h-auto min-h-0 w-full items-center justify-start gap-2 rounded-md bg-transparent px-3 py-2.5 text-xs text-roblox transition-colors hover:bg-white/5 hover:text-roblox/80"
                            variant="ghost"
                            onPress={handleLogout}
                          >
                            <SignOutIcon className="h-3.5 w-3.5" />
                            <span>{t("LOGOUT")}</span>
                          </Button>
                        </div>
                      </div>
                    </Popover.Content>
                  </Popover>
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
