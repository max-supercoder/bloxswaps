import { useQuery } from "@tanstack/react-query";
import { admin } from "@web/src/lib/api/admin";
import { useAdminStore } from "@web/src/stores/admin";

export const userTradesQueryKey = (username: string | undefined) => [
  "admin",
  "userTrades",
  username,
];

export const useUserTradesQuery = () => {
  const { selectedUser } = useAdminStore();

  return useQuery({
    queryKey: userTradesQueryKey(selectedUser?.username),
    queryFn: () => {
      if (!selectedUser) throw new Error("No user selected");
      return admin.fetchUserTrades(selectedUser.username);
    },
    enabled: false, // Manual fetch with refetch()
    retry: false,
    staleTime: 0, // Always refetch when manually triggered
  });
};
