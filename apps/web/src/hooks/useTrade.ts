import { useMutation } from '@tanstack/react-query';
import api from '../lib/api';

interface TradeItem {
  id: string;
  quantity: number;
}

interface CreateTradeDto {
  giveItems: TradeItem[];
  receiveItems: TradeItem[];
}

export function useCreateTrade(onSuccess: () => void, onError: (error: Error) => void) {
  return useMutation({
    mutationFn: async (trade: CreateTradeDto) => {
      const { data } = await api.post('trades', trade);
      return data;
    },
    onSuccess: () => {
      onSuccess();
    },
    onError: (error) => {
      onError(error as Error);
    },
  });
}
