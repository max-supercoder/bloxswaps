import { useQuery } from "@tanstack/react-query";
import { trades } from "@web/src/lib/api/trades";

export const tradeKeys = {
  all: ["trades"] as const,
  nextCancellationCooldown: () =>
    [...tradeKeys.all, "nextCancellationCooldown"] as const,
};

export const useNextCancellationCooldownQuery = () => {
  return useQuery({
    queryKey: tradeKeys.nextCancellationCooldown(),
    queryFn: trades.getNextCancellationCooldown,
    staleTime: 60_000,
  });
};
