import { useInfiniteQuery } from "@tanstack/react-query";
import { admin } from "@web/src/lib/api/admin";

export const adminGiveawayKeys = {
  all: ["adminGiveaways"] as const,
};

const PAGE_SIZE = 20;

export function useAdminGiveawaysQuery() {
  return useInfiniteQuery({
    queryKey: adminGiveawayKeys.all,
    queryFn: ({ pageParam }) =>
      admin.listGiveaways({ page: pageParam, pageSize: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.meta.page < lastPage.meta.totalPages
        ? lastPage.meta.page + 1
        : undefined,
    staleTime: 30 * 1000,
  });
}
