import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { trades } from "@web/src/lib/api/trades";

const tradeKeys = {
  all: ["trades"] as const,
  past: (page: number, pageSize: number) =>
    [...tradeKeys.all, "past", { page, pageSize }] as const,
};

export const usePastTradesQuery = ({
  page = 1,
  pageSize = 20,
}: {
  page?: number;
  pageSize?: number;
} = {}) => {
  return useQuery({
    queryKey: tradeKeys.past(page, pageSize),
    queryFn: () => trades.getPastTrades({ page, pageSize }),
    staleTime: 5 * 60 * 1000,
    placeholderData: keepPreviousData,
  });
};
