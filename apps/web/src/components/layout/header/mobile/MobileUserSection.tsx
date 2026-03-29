"use client";

import { Button, Popover, useOverlayState } from "@heroui/react";
import { ArrowRightIcon, SignOutIcon, UserIcon } from "@phosphor-icons/react";
import { Link } from "@web/src/i18n/navigation";
import { useAuthStore } from "@web/src/stores/auth";
import { useLocale, useTranslations } from "next-intl";
import { useCallback } from "react";
import { SiRoblox } from "react-icons/si";
import RobloxAvatar from "../../../ui/common/RobloxAvatar";
import CoinIcon from "../../../ui/icons/CoinIcon";

const shellClassName =
  "rounded-xl border border-white/10 bg-[#0A0E17]/80 p-1.5";

export default function MobileUserSection() {
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const logout = useAuthStore((s) => s.logout);
  const isLoading = useAuthStore((s) => s.isLoading);
  const openLoginModal = useAuthStore((s) => s.openLoginModal);
  const siteBalance = useAuthStore((s) => s.siteBalance);
  const avatarUrl = useAuthStore((s) => s.avatarUrl);
  const _hasHydrated = useAuthStore((s) => s._hasHydrated);
  const { isOpen: isLogoutOpen, setOpen: setLogoutOpen } = useOverlayState();
  const t = useTranslations();
  const locale = useLocale();

  const handleLogout = useCallback(async () => {
    try {
      await logout();
      setLogoutOpen(false);
    } catch (_error) {
      // Error handled by auth store
    }
  }, [logout, setLogoutOpen]);

  if (!_hasHydrated) return null;

  if (!isAuthenticated) {
    return (
      <div className={shellClassName}>
        <Button
          aria-label="start-trade"
          className="h-12 w-full justify-center gap-2 rounded-lg bg-btn-grad px-4 font-semibold text-white shadow-sm shadow-accent/10"
          fullWidth
          onPress={openLoginModal}
        >
          <SiRoblox className="h-5 w-5" />
          <span>Sign in with Roblox</span>
        </Button>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className={shellClassName}>
        <div className="h-12 animate-pulse rounded-lg bg-white/5" />
      </div>
    );
  }

  return (
    <div className="w-full space-y-2">
      <div className={shellClassName}>
        <div className="flex items-center gap-3 rounded-lg bg-[#1A1D26]/70 px-3 py-3">
          <Link
            className="group flex min-w-0 flex-1 items-center gap-3 rounded-lg border border-transparent transition-colors hover:border-accent/20 hover:bg-accent/5"
            href="/profile"
            locale={locale}
          >
            <RobloxAvatar
              alt={user?.robloxUsername || "User avatar"}
              className="h-10 w-10 shrink-0 border-2 border-accent/20 shadow-lg shadow-accent/5"
              fallback={
                !avatarUrl ? (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1A1D26]">
                    <SiRoblox className="h-5 w-5 text-roblox" />
                  </div>
                ) : (
                  <SiRoblox className="h-5 w-5" />
                )
              }
              src={avatarUrl}
            />
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-sm font-semibold text-white">
                {user?.robloxDisplayName || user?.robloxUsername}
              </h3>
              <p className="truncate text-xs text-gray-400">
                @{user?.robloxUsername}
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-accent">
                <UserIcon className="h-3 w-3" />
                {t("HEADER.VIEW_ROBLOX_PROFILE")}
                <ArrowRightIcon className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </p>
            </div>
          </Link>

          <Popover isOpen={isLogoutOpen} onOpenChange={setLogoutOpen}>
            <Popover.Trigger>
              <Button
                aria-label={t("HEADER.LOGOUT")}
                className="h-10 w-10 rounded-lg border border-white/5 bg-[#1A1D26]/80 text-red-500 transition-all hover:border-red-500/20 hover:bg-[#1A1D26] hover:text-red-400"
                isIconOnly
                variant="ghost"
              >
                <SignOutIcon className="h-5 w-5" />
              </Button>
            </Popover.Trigger>
            <Popover.Content
              className="z-50 overflow-hidden rounded-xl border border-red-500/20 bg-[#171b2d] p-3 shadow-xl"
              offset={8}
              placement="bottom end"
            >
              <div className="text-center">
                <h4 className="mb-2 font-medium text-white">
                  {t("HEADER.LOGOUT")}
                </h4>
                <p className="mb-3 text-sm text-gray-400">
                  Are you sure you want to logout?
                </p>
                <div className="flex gap-2">
                  <Button
                    className="flex-1 rounded-lg border border-white/10 bg-transparent p-2 text-white hover:border-white/20 hover:bg-[#1A1D26]"
                    size="sm"
                    onPress={() => setLogoutOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    className="flex-1 rounded-lg border border-red-500/30 bg-red-500/20 p-2 text-red-400 hover:border-red-500/40 hover:bg-red-500/30"
                    size="sm"
                    onPress={handleLogout}
                  >
                    Logout
                  </Button>
                </div>
              </div>
            </Popover.Content>
          </Popover>
        </div>

        <div className="mt-2 rounded-lg bg-linear-to-r from-accent/5 to-transparent px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-white">
              {t("HEADER.BALANCE")}
            </span>
            <span className="flex items-center gap-2 text-sm font-bold text-white">
              <CoinIcon />
              {siteBalance}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
