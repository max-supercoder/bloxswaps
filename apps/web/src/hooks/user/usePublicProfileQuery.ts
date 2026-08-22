import type { User } from "@bloxswaps/database";
import { useQuery } from "@tanstack/react-query";
import { user } from "@web/src/lib/api/user";

export const publicProfileKeys = {
  all: ["public-profile"] as const,
  detail: (robloxUserId: User["robloxUserId"]) =>
    [...publicProfileKeys.all, robloxUserId] as const,
};

// Pass an empty id to hold the query idle until a user has been picked.
export const usePublicProfileQuery = (robloxUserId: User["robloxUserId"]) =>
  useQuery({
    queryKey: publicProfileKeys.detail(robloxUserId),
    queryFn: () => user.getPublicProfile(robloxUserId),
    enabled: Boolean(robloxUserId),
    retry: false,
  });
