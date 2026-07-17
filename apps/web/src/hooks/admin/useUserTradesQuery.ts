import { useQuery } from "@tanstack/react-query";
import { admin } from "@web/src/lib/api/admin";
import { useAdminStore } from "@web/src/stores/admin";
import type { AdminSearchResultRobloxUser } from "@web/src/types/admin";

export const userTradesQueryKey = (
  username: AdminSearchResultRobloxUser["username"] | undefined,
) => ["admin", "userTrades", username] as const;

export const useUserTradesQuery = ({ enabled }: { enabled: boolean }) => {
  const { selectedUser } = useAdminStore();

  return useQuery({
    queryKey: userTradesQueryKey(selectedUser?.username),
    queryFn: () => {
      if (!selectedUser) throw new Error("No user selected");
      return admin.fetchAllUserTrades(selectedUser.username);
    },
    enabled: enabled && !!selectedUser,
    retry: false,
    staleTime: 0,
  });
};
