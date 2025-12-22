"use client";

import {
  Avatar,
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
  useDisclosure,
} from "@heroui/react";
import { ArrowSquareOutIcon, SignOutIcon } from "@phosphor-icons/react";
import { useAuthStore } from "@web/src/stores/auth";
import { useCallback } from "react";
import { SiRoblox } from "react-icons/si";
import CoinIcon from "../../../ui/icons/CoinIcon";

interface MobileUserSectionProps {
  balance: number;
}

export default function MobileUserSection({ balance }: MobileUserSectionProps) {
  const { user, isAuthenticated, logout, isLoading, openLoginModal } = useAuthStore();
  const { isOpen: isLogoutOpen, onOpen: openLogout, onClose: closeLogout } = useDisclosure();
  const { isOpen: isProfileOpen, onOpen: openProfile, onClose: closeProfile } = useDisclosure();

  const handleLogout = useCallback(async () => {
    try {
      await logout();
      closeLogout();
    } catch (error) {
      // Error handled by auth store
    }
  }, [logout, closeLogout]);

  const openRobloxProfile = useCallback(() => {
    if (user?.robloxUserId) {
      window.open(`https://www.roblox.com/users/${user.robloxUserId}/profile`, "_blank");
    } else {
      window.open("https://www.roblox.com/my/profile", "_blank");
    }
    closeProfile();
  }, [user?.robloxUserId, closeProfile]);

  if (!isAuthenticated) {
    return (
      <div className="w-full p-4 bg-linear-to-r from-[#1A1D26]/70 to-[#1A1D26]/20 rounded-xl backdrop-blur-sm border border-accent/10">
        <div className="flex items-center justify-center">
          <Button
            aria-label="start-trade"
            className="w-full py-3 px-4 bg-linear-to-b from-accent to-accent/80 hover:from-accent/90 hover:to-accent/70 border border-accent/20 rounded-lg shadow-lg shadow-accent/5 flex items-center justify-center gap-2"
            size="lg"
            onPress={() => {
              openLoginModal();
            }}
          >
            <SiRoblox className="h-5 w-5" />
            <span className="text-white font-semibold">Sign in with Roblox</span>
          </Button>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="w-full p-4 bg-linear-to-r from-[#1A1D26]/70 to-[#1A1D26]/20 rounded-xl backdrop-blur-sm border border-accent/10">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-slate-800/60 animate-pulse" />
          <div className="flex-1">
            <div className="w-28 h-4 bg-slate-800/60 rounded animate-pulse mb-2" />
            <div className="w-20 h-3 bg-slate-800/40 rounded animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="p-4 bg-linear-to-r from-[#1A1D26]/70 to-[#1A1D26]/20 rounded-xl backdrop-blur-sm border border-accent/10">
        <div className="flex justify-between items-center gap-4">
          <Popover
            showArrow
            backdrop="opaque"
            classNames={{
              content: "bg-[#171b2d] border border-accent/20 rounded-xl overflow-hidden shadow-xl",
              base: "z-50",
              arrow: "border-accent/20",
            }}
            isOpen={isProfileOpen}
            offset={8}
            placement="bottom"
            onOpenChange={(open) => (open ? openProfile() : closeProfile())}
          >
            <PopoverTrigger>
              <div className="flex items-center gap-2">
                <Avatar
                  alt={user?.robloxUsername || "User avatar"}
                  className="w-12 h-12 border-2 border-accent/20 shadow-lg shadow-accent/5 cursor-pointer"
                  fallback={
                    !user?.avatar || user.avatar === "" ? (
                      <div className="w-12 h-12 rounded-full bg-[#1A1D26] flex items-center justify-center">
                        <SiRoblox className="h-6 w-6 text-roblox" />
                      </div>
                    ) : (
                      <SiRoblox className="h-6 w-6" />
                    )
                  }
                  src={user?.avatar || ""}
                />{" "}
                <div className="flex-1">
                  <h3 className="text-white font-semibold text-lg">
                    {user?.robloxDisplayName || user?.robloxUsername}
                  </h3>
                  <p className="text-gray-400 text-sm">@{user?.robloxUsername}</p>
                </div>
              </div>
            </PopoverTrigger>
            <PopoverContent className="p-0">
              <Button
                className="w-full bg-transparent hover:bg-accent/10 text-white p-3 rounded-lg flex items-center gap-2 justify-start"
                startContent={<ArrowSquareOutIcon className="h-4 w-4 text-accent" />}
                onPress={openRobloxProfile}
              >
                <span className="text-sm font-medium">View on Roblox</span>
              </Button>
            </PopoverContent>
          </Popover>

          <Popover
            showArrow
            backdrop="opaque"
            classNames={{
              content: "bg-[#171b2d] border border-red-500/20 rounded-xl overflow-hidden shadow-xl",
              base: "z-50",
              arrow: "border-red-500/20",
            }}
            isOpen={isLogoutOpen}
            offset={8}
            placement="bottom-end"
            onOpenChange={(open) => (open ? openLogout() : closeLogout())}
          >
            <PopoverTrigger>
              <Button
                className="h-auto flex items-center justify-center gap-2 bg-[#1A1D26]/80 hover:bg-[#1A1D26] text-red-500 hover:text-red-400 p-3 rounded-lg border border-white/5 hover:border-red-500/20 transition-all duration-300"
                startContent={<SignOutIcon className="h-5 w-5" />}
              >
                <span className="text-xs font-medium">Logout</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent className="p-3">
              <div className="text-center">
                <h4 className="text-white font-medium mb-2">Confirm Logout</h4>
                <p className="text-gray-400 text-sm mb-3">Are you sure you want to logout?</p>
                <div className="flex gap-2">
                  <Button
                    className="flex-1 bg-transparent hover:bg-[#1A1D26] text-white border border-white/10 hover:border-white/20 p-2 rounded-lg"
                    size="sm"
                    onPress={closeLogout}
                  >
                    Cancel
                  </Button>
                  <Button
                    className="flex-1 bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/30 hover:border-red-500/40 p-2 rounded-lg"
                    size="sm"
                    onPress={handleLogout}
                  >
                    Logout
                  </Button>
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2">
          <div className="flex items-center justify-between bg-linear-to-r from-accent/5 to-transparent p-3 rounded-lg">
            <div className="flex items-center gap-2">
              <span className="text-white text-sm font-medium">Balance</span>
            </div>
            <span className="text-white text-sm font-bold flex items-center gap-2">
              <CoinIcon />
              {balance}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
