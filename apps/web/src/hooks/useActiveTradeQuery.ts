import { useQuery } from '@tanstack/react-query';
import { TradeRole } from '@web/src/utils/constants';
import { ActiveTradeResponse, TradePollResponse } from '../@types/api.responses';
import { apiService } from '../lib/api';
import { useAuthStore } from '../stores/auth';
import { useProductsStore } from '../stores/products';
import { SelectableItem, useCartStore } from '../stores/cart';
import { useTradeStore } from '../stores/trade';

export interface ActiveTradeItem extends SelectableItem {
  tradeRole: TradeRole;
}

export const useActiveTradeQuery = () => {
  const { isAuthenticated } = useAuthStore();
  const { setActiveTrade, setActiveBot } = useTradeStore();
  const allItems = useProductsStore((state) => state.allItems);
  const setSelectedReceiveItems = useCartStore((state) => state.setSelectedReceiveItems);
  const setSelectedSendItems = useCartStore((state) => state.setSelectedSendItems);

  const parseTradeItems = (
    items: TradePollResponse['items'] | ActiveTradeResponse['trade']['items']
  ): ActiveTradeItem[] => {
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
  };

  return useQuery({
    queryKey: ['activeTrade'],
    queryFn: () => apiService.trades.getActive(),
    enabled: isAuthenticated,
    onSuccess: (data) => {
      if (data) {
        const tradeItems = parseTradeItems(data.trade.items);
        setSelectedSendItems(tradeItems.filter((item) => item.tradeRole === TradeRole.GIVE));
        setSelectedReceiveItems(tradeItems.filter((item) => item.tradeRole === TradeRole.RECEIVE));
        setActiveTrade(data);
        setActiveBot(data.bot);
      } else {
        setActiveTrade(null);
        setActiveBot(null);
      }
    },
    onError: () => {
      setActiveTrade(null);
      setActiveBot(null);
    },
    retry: false,
  });
};
