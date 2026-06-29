import { useQuery } from "@tanstack/react-query";
import { admin } from "@web/src/lib/api/admin";

export const adminItemGroupKeys = {
  all: ["adminItemGroups"] as const,
};

export function useAdminItemGroupsQuery() {
  return useQuery({
    queryKey: adminItemGroupKeys.all,
    queryFn: () => admin.getItemGroups(),
    staleTime: 60 * 1000,
  });
}
