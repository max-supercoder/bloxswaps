import { useQuery } from "@tanstack/react-query";
import { inventory } from "@web/src/lib/api/inventory";

export const adminItemKeys = {
  all: ["adminItems"] as const,
};

export function useAdminItemsQuery() {
  return useQuery({
    queryKey: adminItemKeys.all,
    queryFn: () => inventory.getItems(),
    staleTime: 60 * 1000,
  });
}
