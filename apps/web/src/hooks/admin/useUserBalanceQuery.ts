import type { User } from "@bloxswaps/database";
import { useQuery } from "@tanstack/react-query";
import { admin } from "@web/src/lib/api/admin";
import { useAdminStore } from "@web/src/stores/admin";

export const adminUserKeys = {
  all: ["admin", "user"] as const,
  balance: (robloxUserId: User["robloxUserId"] | undefined) =>
    [...adminUserKeys.all, "balance", robloxUserId] as const,
};

export const useUserBalanceQuery = () => {
  const { selectedUser } = useAdminStore();

  return useQuery({
    queryKey: adminUserKeys.balance(selectedUser?.robloxUserId),
    queryFn: () => {
      if (!selectedUser) throw new Error("No user selected");
      return admin.getUserBalance(selectedUser.robloxUserId);
    },
    enabled: !!selectedUser,
    // A 404 is the routine answer for a Roblox account that never signed up here — don't retry it.
    retry: false,
    staleTime: 30 * 1000,
  });
};
