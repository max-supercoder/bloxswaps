import { useQuery } from "@tanstack/react-query";
import { admin } from "@web/src/lib/api/admin";
import { useAdminStore } from "@web/src/stores/admin";

export const userTransactionsQueryKey = (username: string | undefined) => [
  "admin",
  "userTransactions",
  username,
];

export const useUserTransactionsQuery = () => {
  const { selectedUser } = useAdminStore();

  return useQuery({
    queryKey: userTransactionsQueryKey(selectedUser?.username),
    queryFn: () => {
      if (!selectedUser) throw new Error("No user selected");
      return admin.fetchUserTransactions(selectedUser.username);
    },
    enabled: false, // Manual fetch with refetch()
    retry: false,
    staleTime: 0, // Always refetch when manually triggered
  });
};
