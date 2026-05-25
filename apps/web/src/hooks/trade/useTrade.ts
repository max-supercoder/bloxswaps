import type {
  CancelOngoingTradesResponseDto,
  CreateTradeRequestDto,
  TradeResponseDto,
} from "@bloxswaps/dto";
import { useMutation } from "@tanstack/react-query";
import { apiService } from "../../lib/api";

export type CreateTradeRequest = CreateTradeRequestDto;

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
  onSuccess: (data: CancelOngoingTradesResponseDto) => void,
  onError: (error: Error) => void,
) {
  return useMutation<CancelOngoingTradesResponseDto, Error, void>({
    mutationFn: async () => {
      const data = await apiService.trades.cancel();
      return data;
    },
    onSuccess,
    onError,
  });
}
