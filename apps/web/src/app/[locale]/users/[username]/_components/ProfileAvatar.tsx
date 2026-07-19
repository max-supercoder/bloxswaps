"use client";

import type { User } from "@bloxswaps/database";
import { useRobloxAvatar } from "@web/src/hooks/util/useRobloxAvatar";
import Image from "next/image";

// Client leaf only because a missing avatarUrl falls back to a browser-only Roblox fetch.
export default function ProfileAvatar({
  robloxUserId,
  avatarUrl,
  displayName,
  alt,
}: {
  robloxUserId: User["robloxUserId"];
  avatarUrl: User["avatarUrl"];
  displayName: User["robloxDisplayName"];
  alt: string;
}) {
  const resolvedUrl = useRobloxAvatar(robloxUserId, avatarUrl);

  return (
    <div className="relative">
      <div className="absolute -inset-1 rounded-xl bg-linear-to-br from-accent/30 via-accent/10 to-transparent blur-sm" />
      <div className="relative grid size-16 place-items-center overflow-hidden rounded-xl border-2 border-border/60 bg-overlay text-xl font-black text-muted">
        {resolvedUrl ? (
          <Image
            alt={alt}
            className="object-cover"
            fill
            sizes="64px"
            src={resolvedUrl}
          />
        ) : (
          displayName.charAt(0).toUpperCase()
        )}
      </div>
    </div>
  );
}
