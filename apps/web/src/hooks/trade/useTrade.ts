import type { CreateTradeDto, TradeResponseDto } from "@bloxswaps/dto";
import { useMutation } from "@tanstack/react-query";
import { apiService } from "../../lib/api";
export type CreateTradeRequest = InstanceType<typeof CreateTradeDto>;

export function useCreateTrade(
  onSuccess: (data: TradeResponseDto) => void,
  onError: (error: Error) => void,
) {
  return useMutation({
    mutationFn: async (trade: CreateTradeRequest) => {
      const data = await apiService.trades.create(trade);
      return data;
    },
    onSuccess,
    onError,
  });
}

export function useCancelTrade(
  onSuccess: () => void,
  onError: (error: Error) => void,
) {
  return useMutation({
    mutationFn: async () => {
      const data = await apiService.trades.cancel();
      return data;
    },
    onSuccess,
    onError,
  });
}
