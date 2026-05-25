import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { admin } from "@web/src/lib/api/admin";
import { useAdminStore } from "@web/src/stores/admin";

export const userTradesQueryKey = (
  username: string | undefined,
  page: number,
  pageSize: number,
) => ["admin", "userTrades", username, { page, pageSize }] as const;

export const useUserTradesQuery = ({
  page,
  pageSize,
  enabled,
}: {
  page: number;
  pageSize: number;
  enabled: boolean;
}) => {
  const { selectedUser } = useAdminStore();

  return useQuery({
    queryKey: userTradesQueryKey(selectedUser?.username, page, pageSize),
    queryFn: () => {
      if (!selectedUser) throw new Error("No user selected");
      return admin.fetchUserTrades(selectedUser.username, { page, pageSize });
    },
    enabled: enabled && !!selectedUser,
    placeholderData: keepPreviousData,
    retry: false,
    staleTime: 0,
  });
};
