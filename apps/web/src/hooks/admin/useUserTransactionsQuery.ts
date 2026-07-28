import type { User } from "@bloxswaps/database";
import { useQuery } from "@tanstack/react-query";
import { admin } from "@web/src/lib/api/admin";
import { useAdminStore } from "@web/src/stores/admin";

export const userTransactionsQueryKey = (
  robloxUserId: User["robloxUserId"] | undefined,
) => ["admin", "userTransactions", robloxUserId] as const;

export const useUserTransactionsQuery = () => {
  const { selectedUser } = useAdminStore();

  return useQuery({
    queryKey: userTransactionsQueryKey(selectedUser?.robloxUserId),
    queryFn: () => {
      if (!selectedUser) throw new Error("No user selected");
      return admin.fetchUserTransactions(selectedUser.robloxUserId);
    },
    enabled: false, // Manual fetch with refetch()
    retry: false,
    staleTime: 0, // Always refetch when manually triggered
  });
};
