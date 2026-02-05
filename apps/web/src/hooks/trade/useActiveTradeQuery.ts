import { BotTradeStatus, TradeRole } from '@bloxswaps/database';
import type { BotTradeResponseDto } from '@bloxswaps/dto';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';

import { apiService } from '../../lib/api';
import { useAuthStore } from '../../stores/auth';
import { type SelectableItem, useCartStore } from '../../stores/cart';
import { useProductsStore } from '../../stores/products';
import { useTradeStore } from '../../stores/trade';

export interface ActiveTradeItem extends SelectableItem {
  tradeRole: TradeRole;
}

export const useActiveTradeQuery = () => {
  const { isAuthenticated } = useAuthStore();
  const { setActiveTrade, setCurrentStep } = useTradeStore();
  const allItems = useProductsStore((state) => state.allItems);
  const setSelectedReceiveItems = useCartStore((state) => state.setSelectedReceiveItems);
  const setSelectedSendItems = useCartStore((state) => state.setSelectedSendItems);

  const parseTradeItems = useCallback((items: BotTradeResponseDto['items']): ActiveTradeItem[] => {
    if (!items || items.length === 0) return [];
    const allItemsMap = new Map(allItems.map((item) => [item.id, item]));
    return items
      .map((item) => {
        const itemDetails = allItemsMap.get(item.itemDetailsId);
        if (!itemDetails) {
          return undefined;
        }
        return {
          ...itemDetails,
          selectedQuantity: item.quantity,
          maxQuantity: itemDetails.userQuantity ?? itemDetails.availableQuantity ?? 0,
          tradeRole: item.tradeRole,
        };
      })
      .filter((item): item is ActiveTradeItem => !!item);
  }, [allItems]);

  const queryResult = useQuery({
    queryKey: ['activeTrade'],
    queryFn: () => apiService.trades.getActive(),
    enabled: isAuthenticated,
    retry: false,
  });

  useEffect(() => {
    const data = queryResult.data;
    if (data) {
      const botTrades = data.botTrades;
      const tradeItems = parseTradeItems(botTrades.flatMap((bt) => bt.items));
      setSelectedSendItems(tradeItems.filter((item) => item.tradeRole === TradeRole.USER));
      setSelectedReceiveItems(tradeItems.filter((item) => item.tradeRole === TradeRole.APP));
      setActiveTrade(data);
      const currentStep = botTrades
        .filter((bt) => bt.status === BotTradeStatus.IN_PROGRESS)
        .sort((a, b) => a.executionOrder - b.executionOrder)
        .at(0);

      setCurrentStep(currentStep ?? null);
    } else if (queryResult.isSuccess) {
      setActiveTrade(null);
      setCurrentStep(null);
    }
  }, [
    parseTradeItems,
    queryResult.data,
    queryResult.isSuccess,
    setActiveTrade,
    setCurrentStep,
    setSelectedReceiveItems,
    setSelectedSendItems,
  ]);

  useEffect(() => {
    if (queryResult.isError) {
      setActiveTrade(null);
      setCurrentStep(null);
    }
  }, [queryResult.isError, setActiveTrade, setCurrentStep]);

  return queryResult;
};
