import { useQuery } from "@tanstack/react-query";
import { fetchRobloxAvatar } from "@web/src/utils/roblox";

export const useRobloxAvatar = (userId?: string | number | null) =>
  useQuery({
    queryKey: ["roblox-avatar", userId],
    queryFn: () => fetchRobloxAvatar(String(userId)),
    enabled: !!userId,
    staleTime: 3600_000,
  });
