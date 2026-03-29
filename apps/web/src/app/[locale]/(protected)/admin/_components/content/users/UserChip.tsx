"use client";

import { UserIcon, XIcon } from "@phosphor-icons/react";
import RobloxAvatar from "@web/src/components/ui/common/RobloxAvatar";
import type { AdminSearchResultRobloxUser } from "@web/src/types/admin";
import { motion } from "motion/react";

interface UserChipProps {
  user: AdminSearchResultRobloxUser;
  onRemove?: () => void;
  isRemovable?: boolean;
  size?: "sm" | "md" | "lg";
  variant?:
    | "flat"
    | "solid"
    | "bordered"
    | "light"
    | "faded"
    | "shadow"
    | "dot";
}

/**
 * UserChip Component
 *
 * Displays a selected user as a chip with avatar, name, and optional remove button.
 * Replaces the simple userId string with a rich user representation.
 * Supports both Database User and RobloxUser objects.
 */
export default function UserChip({
  user,
  onRemove,
  isRemovable = false,
  size = "md",
  variant: _variant = "flat",
}: UserChipProps) {
  const displayName = user.displayName || user.username;
  const username = user.username;
  const avatarUrl = user.avatarUrl || "";

  const chipSizes = {
    sm: "h-8 px-2 text-xs",
    md: "h-10 px-3 text-sm",
    lg: "h-12 px-4 text-base",
  };

  const avatarSizes = {
    sm: "w-4 h-4",
    md: "w-6 h-6",
    lg: "w-8 h-8",
  };

  return (
    <motion.div
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.8 }}
      initial={{ opacity: 0, scale: 0.8 }}
      transition={{ duration: 0.2 }}
    >
      <div
        className={`
        inline-flex items-center gap-2 rounded-full border border-[#EA384D]/30
        bg-linear-to-r from-[#EA384D]/10 to-[#D31027]/10 text-white
        ${chipSizes[size]}
      `}
      >
        <RobloxAvatar
          alt={username}
          className={`${avatarSizes[size]} border border-[#EA384D]/20`}
          fallback={
            <UserIcon size={size === "sm" ? 12 : size === "md" ? 16 : 20} />
          }
          src={avatarUrl}
        />
        <div className="flex min-w-0 flex-col items-start">
          <span className="truncate font-medium">{displayName}</span>
          {displayName !== username ? (
            <span className="text-xs text-gray-400">@{username}</span>
          ) : null}
        </div>
        {isRemovable && onRemove ? (
          <button
            aria-label="Remove user"
            className="ml-1 cursor-pointer rounded-full p-0.5 transition-colors hover:bg-[#EA384D]/20"
            onClick={onRemove}
            type="button"
          >
            <XIcon
              size={size === "sm" ? 10 : size === "md" ? 12 : 14}
              weight="light"
            />
          </button>
        ) : null}
      </div>
    </motion.div>
  );
}
