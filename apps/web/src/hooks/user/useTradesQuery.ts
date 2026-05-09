import { useQuery } from "@tanstack/react-query";
import { trades } from "@web/src/lib/api/trades";

const tradeKeys = {
  all: ["trades"] as const,
  past: () => [...tradeKeys.all, "past"] as const,
};

export const usePastTradesQuery = () => {
  return useQuery({
    queryKey: tradeKeys.past(),
    queryFn: trades.getPastTrades,
    staleTime: 5 * 60 * 1000,
  });
};
