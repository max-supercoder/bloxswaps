import type { User } from "@bloxswaps/database";
import { useQuery } from "@tanstack/react-query";
import { fetchRobloxAvatar } from "@web/src/utils/roblox";

// Prefers the stored avatar URL; falls back to fetching from Roblox only when it's missing.
export function useRobloxAvatar(
  robloxUserId: User["robloxUserId"],
  avatarUrl: User["avatarUrl"],
) {
  const { data: fetched } = useQuery({
    queryKey: ["roblox-avatar", robloxUserId],
    queryFn: () => fetchRobloxAvatar(robloxUserId),
    enabled: !avatarUrl && !!robloxUserId,
    staleTime: 3_600_000,
  });

  return avatarUrl ?? fetched ?? null;
}
