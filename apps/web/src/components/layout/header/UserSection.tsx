"use client";

import {
  Avatar,
  Button,
  Divider,
  Popover,
  PopoverContent,
  PopoverTrigger,
  useDisclosure,
} from "@heroui/react";
import {
  BroadcastIcon,
  CaretDownIcon,
  ShieldIcon,
  SignOutIcon,
  UserIcon,
} from "@phosphor-icons/react";
import { Link } from "@web/src/i18n/navigation";
import { useAuthStore } from "@web/src/stores/auth";
import { AnimatePresence, motion } from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import { SiRoblox } from "react-icons/si";
import Balance from "./Balance";

// Animation variants with more robust configurations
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
};

const itemVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.15, ease: "easeOut" },
  },
};

export default function UserSection() {
  const { logout, isLoading: storeLoading, openLoginModal, isInitialized, user } = useAuthStore();
  const isUserLoading = storeLoading && !user;

  const { onClose: closeLogout } = useDisclosure();
  const { isOpen: isUserMenuOpen, onOpen: openUserMenu, onClose: closeUserMenu } = useDisclosure();
  const t = useTranslations("HEADER");
  const locale = useLocale();

  const showRealUsername = useMemo(() => {
    if (!user) return false;
    return user.robloxUsername;
  }, [user]);

  const handleLogout = useCallback(async () => {
    try {
      await logout();
      closeLogout();
      closeUserMenu();
    } catch (error) {
      // Error handled by auth store
    }
  }, [logout, closeLogout, closeUserMenu]);

  const openRobloxProfile = useCallback(() => {
    if (user?.robloxUserId) {
      window.open(`https://www.roblox.com/users/${user.robloxUserId}/profile`, "_blank");
      closeUserMenu();
    } else {
      // window.open("https://www.roblox.com/my/profile", "_blank");
    }
  }, [user?.robloxUserId, closeUserMenu]);

  const loginButton = (
    <Button
      aria-label={t("START_TRADING")}
      className="px-[18px] py-[11px] bg-btn-grad border-roblox border rounded-md shadow justify-center items-center gap-[9px] inline-flex"
      onPress={openLoginModal}
    >
      <p className="text-white text-sm font-semibold">{t("START_TRADING")}</p>
    </Button>
  );

  if (!storeLoading && isInitialized && !user) return loginButton;

  return (
    <div className="flex items-center h-full">
      <AnimatePresence initial={false} mode="wait">
        {isUserLoading ? (
          <motion.div
            key="loading"
            animate={{ opacity: 1 }}
            className="flex items-center h-full w-full opacity-100"
            exit={{ opacity: 0 }}
            initial={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onAnimationComplete={() => {
              // Ensure final opacity is set
              const element = document.querySelector("[data-loading-skeleton]");
              if (element) {
                (element as HTMLElement).style.opacity = "1";
              }
            }}
          >
            <div data-loading-skeleton className="flex items-center gap-3">
              {/* Balance skeleton - hidden on mobile, visible on lg screens */}
              <div className="hidden lg:block mr-2">
                <div className="w-20 h-8 bg-slate-800/60 rounded-md animate-pulse" />
              </div>

              {/* Avatar skeleton */}
              <div className="w-6 h-6 rounded-full bg-slate-800/60 animate-pulse" />

              {/* Username skeleton */}
              <div className="w-24 h-4 bg-slate-800/60 rounded animate-pulse" />
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="content"
            animate={{ opacity: 1 }}
            className="flex items-center h-full w-full opacity-100"
            exit={{ opacity: 0 }}
            initial={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onAnimationComplete={() => {
              // Ensure final opacity is set
              const element = document.querySelector("[data-content-section]");
              if (element) {
                (element as HTMLElement).style.opacity = "1";
              }
            }}
          >
            <div data-content-section className="flex items-center h-full w-full">
              {!isUserLoading && (
                <div className="hidden lg:block mr-2 opacity-100">
                  <Balance />
                </div>
              )}

              <motion.div
                animate="visible"
                className="flex items-center h-full opacity-100"
                initial="hidden"
                variants={containerVariants}
                onAnimationComplete={() => {
                  // Ensure final opacity is set
                  const element = document.querySelector("[data-user-menu]");
                  if (element) {
                    (element as HTMLElement).style.opacity = "1";
                  }
                }}
              >
                <div data-user-menu className="opacity-100">
                  <Popover
                    classNames={{
                      content:
                        "bg-darkBlue border border-[#fa4257]/20 shadow-xl rounded-xl z-50 overflow-hidden p-2",
                      backdrop: "bg-black/50",
                    }}
                    isOpen={isUserMenuOpen}
                    motionProps={{
                      variants: {
                        enter: {
                          y: 0,
                          opacity: 1,
                          scale: 1,
                          transition: {
                            duration: 0.15,
                            ease: "easeOut",
                          },
                        },
                        exit: {
                          y: -5,
                          opacity: 0,
                          scale: 0.98,
                          transition: {
                            duration: 0.1,
                            ease: "easeIn",
                          },
                        },
                      },
                      initial: "exit",
                      animate: "enter",
                      exit: "exit",
                    }}
                    placement="bottom-end"
                    onOpenChange={(open) => (open ? openUserMenu() : closeUserMenu())}
                  >
                    <PopoverTrigger>
                      <motion.div
                        className="flex items-center h-full cursor-pointer hover:opacity-90 opacity-100"
                        variants={itemVariants}
                      >
                        <Avatar
                          alt={user?.robloxUsername || "User avatar"}
                          className="w-6 h-6 my-auto"
                          fallback={
                            !user?.avatar || user.avatar === "" ? (
                              <div className="w-6 h-6 rounded-full bg-[#1A1D26] flex items-center justify-center">
                                <SiRoblox className="h-4 w-4 text-roblox" />
                              </div>
                            ) : (
                              <SiRoblox className="h-4 w-4" />
                            )
                          }
                          src={user?.avatar || ""}
                        />
                        {showRealUsername && user?.robloxUsername && (
                          <span className="text-white text-sm font-medium ml-2">
                            {user.robloxUsername}
                          </span>
                        )}
                        <CaretDownIcon className="h-4 w-4 ml-1" />
                      </motion.div>
                    </PopoverTrigger>
                    <PopoverContent className="bg-[#1A1D26]/40 backdrop-blur-sm">
                      <div className="flex flex-col items-center relative z-10 p-1 w-full">
                        <div className="flex items-center justify-start gap-3 pb-2 w-full">
                          <Avatar
                            alt={user?.robloxUsername || "User avatar"}
                            className="w-10 h-10"
                            fallback={
                              !user?.avatar || user.avatar === "" ? (
                                <div className="w-10 h-10 rounded-full bg-[#1A1D26] flex items-center justify-center">
                                  <SiRoblox className="h-5 w-5 text-roblox" />
                                </div>
                              ) : (
                                <SiRoblox className="h-5 w-5" />
                              )
                            }
                            src={user?.avatar || ""}
                          />
                          <div className="flex flex-col">
                            <p className="text-white text-sm font-semibold">
                              {user?.robloxDisplayName || user?.robloxUsername}
                            </p>
                            <p className="text-slate-400 text-xs">@{user?.robloxUsername}</p>
                          </div>
                        </div>

                        <Divider className="w-full" />

                        <div className="flex flex-col gap-1 mt-1">
                          {/* Profile option */}
                          <Button
                            className="flex items-center justify-start gap-2 text-slate-300 hover:text-white text-xs py-1.5 transition-colors hover:bg-white/5 w-full"
                            onPress={openRobloxProfile}
                          >
                            <UserIcon className="h-3.5 w-3.5" />
                            <span>{t("VIEW_ROBLOX_PROFILE")}</span>
                          </Button>

                          <Button
                            as={Link}
                            className="flex items-center justify-start gap-2 text-slate-300 hover:text-white text-xs py-1.5 transition-colors hover:bg-white/5 w-full"
                            href="/affiliate"
                            locale={locale}
                          >
                            <BroadcastIcon className="h-3.5 w-3.5" />
                            <span>Affiliate</span>
                          </Button>

                          {user?.roles.includes("ADMIN") && (
                            <Button
                              as="a"
                              className="flex items-center justify-start gap-2 text-amber-400 hover:text-amber-300 text-xs py-1.5 transition-colors hover:bg-white/5 w-full"
                              href="/admin"
                            >
                              <ShieldIcon className="h-3.5 w-3.5" />
                              <span>Admin Panel</span>
                            </Button>
                          )}

                          {/* Logout option */}
                          <Button
                            className="flex items-center justify-start gap-2 text-roblox hover:text-roblox/80 text-xs py-1.5 transition-colors hover:bg-white/5 w-full"
                            onPress={handleLogout}
                          >
                            <SignOutIcon className="h-3.5 w-3.5" />
                            <span>{t("LOGOUT")}</span>
                          </Button>
                        </div>
                      </div>
                    </PopoverContent>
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
