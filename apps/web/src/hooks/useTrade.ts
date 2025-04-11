import { TradeResponseDto } from '@api/src/modules/trade/dto/create-trade-response.dto';
import { CreateTradeDto } from '@api/src/modules/trade/dto/create-trade.dto';
import { useMutation } from '@tanstack/react-query';
import { cancelTrade, createTrade } from '../lib/api';

export type CreateTradeRequest = InstanceType<typeof CreateTradeDto>;

export function useCreateTrade(
  onSuccess: (data: TradeResponseDto) => void,
  onError: (error: Error) => void
) {
  return useMutation({
    mutationFn: async (trade: CreateTradeRequest) => {
      const data = await createTrade(trade);
      return data;
    },
    onSuccess: (data) => {
      onSuccess(data);
    },
    onError: (error) => {
      onError(error as Error);
    },
  });
}

export function useCancelTrade(onSuccess: (data: any) => void, onError: (error: Error) => void) {
  return useMutation({
    mutationFn: async () => {
      const data = await cancelTrade();
      return data;
    },
    onSuccess: (data) => {
      onSuccess(data);
    },
    onError: (error) => {
      onError(error as Error);
    },
  });
}
