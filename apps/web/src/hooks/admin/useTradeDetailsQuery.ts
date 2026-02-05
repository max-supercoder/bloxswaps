import { useQuery } from "@tanstack/react-query";
import { admin } from "@web/src/lib/api/admin";

export const tradeDetailsQueryKey = (tradeId: string | undefined) => [
  "admin",
  "tradeDetails",
  tradeId,
];

export const useTradeDetailsQuery = (tradeId: string | undefined) => {
  return useQuery({
    queryKey: tradeDetailsQueryKey(tradeId),
    queryFn: () => {
      if (!tradeId) throw new Error("No trade ID provided");
      return admin.fetchTradeById(tradeId);
    },
    enabled: !!tradeId,
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
    retry: 1,
  });
};
