import { SelectableItem, useProductsStore } from '@web/src/stores/products';
import Decimal from 'decimal.js';
import { useMemo } from 'react';
import { useAuthStore } from '../stores/auth';

export function useTradeCalculations() {
  const { selectedReceiveItems, selectedSendItems } = useProductsStore();
  const { user, isAuthenticated } = useAuthStore();

  const siteBalance = useMemo(() => {
    if (!isAuthenticated) return new Decimal(0);
    return new Decimal(user?.siteBalance ?? 0);
  }, [isAuthenticated, user?.siteBalance]);

  const giveItemsValue = useMemo(() => {
    return selectedSendItems.reduce(
      (acc, item: SelectableItem) =>
        acc.plus(new Decimal(item.currentPrices.buyPrice).times(item.selectedQuantity)),
      new Decimal(0)
    );
  }, [selectedSendItems]);

  const receiveItemsValue = useMemo(() => {
    return selectedReceiveItems.reduce(
      (acc, item: SelectableItem) =>
        acc.plus(new Decimal(item.currentPrices.sellPrice).times(item.selectedQuantity)),
      new Decimal(0)
    );
  }, [selectedReceiveItems]);

  // Positive if the items user gives are worth more than user receives
  const netTradeValue = useMemo(() => {
    return giveItemsValue.minus(receiveItemsValue);
  }, [giveItemsValue, receiveItemsValue]);

  const siteBalanceAfterTrade = useMemo(() => {
    return siteBalance.plus(netTradeValue);
  }, [siteBalance, netTradeValue]);

  // Amount needed if siteBalanceAfterTrade is negative
  const amountNeeded = useMemo(() => {
    return siteBalanceAfterTrade.isNegative()
      ? siteBalanceAfterTrade.absoluteValue()
      : new Decimal(0);
  }, [siteBalanceAfterTrade]);

  // calculate the amount needed for the trade to go through
  return {
    siteBalance, // User's current balance
    giveItemsValue, // Value of items user is giving
    receiveItemsValue, // Value of items user is receiving
    netTradeValue, // Net value change from the trade
    siteBalanceAfterTrade, // User's balance after the trade completes
    amountNeeded, // Additional balance needed if siteBalanceAfterTrade is negative
  };
}
