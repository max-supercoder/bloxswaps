import type { User } from "@bloxswaps/database";
import { useQuery } from "@tanstack/react-query";
import { admin } from "@web/src/lib/api/admin";
import { useAdminStore } from "@web/src/stores/admin";

// Keyed on the roblox id, not the name: a name-keyed cache re-serves one user's trade history
// under another's selection if a name is released and reclaimed within an admin session.
export const userTradesQueryKey = (
  robloxUserId: User["robloxUserId"] | undefined,
) => ["admin", "userTrades", robloxUserId] as const;

export const useUserTradesQuery = ({ enabled }: { enabled: boolean }) => {
  const { selectedUser } = useAdminStore();

  return useQuery({
    queryKey: userTradesQueryKey(selectedUser?.robloxUserId),
    queryFn: () => {
      if (!selectedUser) throw new Error("No user selected");
      return admin.fetchAllUserTrades(selectedUser.robloxUserId);
    },
    enabled: enabled && !!selectedUser,
    retry: false,
    staleTime: 0,
  });
};
