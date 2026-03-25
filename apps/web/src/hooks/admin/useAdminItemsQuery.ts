import { useQuery } from "@tanstack/react-query";
import { inventory } from "@web/src/lib/api/inventory";

export function useAdminItemsQuery() {
  return useQuery({
    queryKey: ["adminItems"],
    queryFn: () => inventory.getItems(),
    staleTime: 60 * 1000,
  });
}
