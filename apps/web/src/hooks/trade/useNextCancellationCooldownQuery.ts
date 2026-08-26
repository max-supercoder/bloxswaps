import { useQuery } from "@tanstack/react-query";
import { trades } from "@web/src/lib/api/trades";
import { useAuthStore } from "../../stores/auth";

const tradeKeys = {
  all: ["trades"] as const,
  nextCancellationCooldown: () =>
    [...tradeKeys.all, "nextCancellationCooldown"] as const,
};

export const useNextCancellationCooldownQuery = () => {
  const { isAuthenticated } = useAuthStore();

  return useQuery({
    queryKey: tradeKeys.nextCancellationCooldown(),
    queryFn: trades.getNextCancellationCooldown,
    enabled: isAuthenticated,
    staleTime: 60_000,
  });
};
