import { useQuery } from "@tanstack/react-query";
import { admin } from "@web/src/lib/api/admin";

export const adminGiveawayKeys = {
  all: ["adminGiveaways"] as const,
};

export function useAdminGiveawaysQuery() {
  return useQuery({
    queryKey: adminGiveawayKeys.all,
    queryFn: () => admin.listGiveaways(),
    staleTime: 30 * 1000,
  });
}
