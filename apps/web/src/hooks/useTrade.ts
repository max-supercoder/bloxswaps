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

export function useCreateTrade(onSuccess: (data: any) => void, onError: (error: Error) => void) {
  return useMutation({
    mutationFn: async (trade: CreateTradeDto) => {
      const { data } = await api.post('trades', trade);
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
