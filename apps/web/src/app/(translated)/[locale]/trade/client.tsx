'use client';
import { useDisclosure } from '@heroui/react';
import { InventoryItem } from '@web/src/@types/api.responses';
import MidFilters from '@web/src/components/trade/filters/MidFilters';
import ReceiveTrade from '@web/src/components/trade/grids/ReceiveTrade';
import SendTrade from '@web/src/components/trade/grids/SendTrade';
import MobileStartTradeButton from '@web/src/components/trade/MobileStartTradeButton';
import TradeTabs from '@web/src/components/trade/MobileTradeTabs';
import CartModal from '@web/src/components/trade/modals/CartModal';
import SendItemsModal from '@web/src/components/trade/modals/StartTradeModal';
import { useFetchUserInventory } from '@web/src/hooks/useInventory';
import { useInventoryRequestPolling } from '@web/src/hooks/useInventoryRequestPolling';
import { useCancelTrade, useCreateTrade } from '@web/src/hooks/useTrade';
import { useTradePolling } from '@web/src/hooks/useTradePolling';
import { useAuthStore } from '@web/src/stores/auth';
import { useInventoryStore } from '@web/src/stores/inventory';
import { useProductsStore } from '@web/src/stores/products';
import { useTradeStore } from '@web/src/stores/trade';
import { renderToast } from '@web/src/utils/toast/renderError';
import { isAxiosError } from 'axios';
import React, { useEffect, useState } from 'react';

interface ClientProps {
  items: InventoryItem[];
}

export default function Client(props: ClientProps) {
  const { items } = props;

  const { setSiteInventory, setUserInventory } = useInventoryStore();
  useEffect(() => {
    setSiteInventory(items);
  }, [items, setSiteInventory]);

  const { setAllReceiveItems, setAllItems } = useProductsStore();

  useEffect(() => {
    // Always update the primary item list
    setAllItems(items);

    // Always update the source list for the RECEIVE side (based on sellPrice)
    setAllReceiveItems(
      items
        .filter((item) => item.availableQuantity > 0)
        .filter((item) => item.currentPrices.sellPrice)
    );

    // Only depends on items changing now for receive/all items
  }, [items, setAllReceiveItems, setAllItems]);

  const {
    isOpen: isSendItemsModalOpen,
    onOpen: onSendItemsModalOpen,
    onClose: onSendItemsModalClose,
  } = useDisclosure();

  const {
    isOpen: isCartModalOpen,
    onOpen: onCartModalOpen,
    onClose: onCartModalClose,
  } = useDisclosure();

  const { isAuthenticated } = useAuthStore();
  const { startPolling } = useInventoryRequestPolling();
  const { selectedReceiveItems, selectedSendItems } = useProductsStore();
  const { setActiveBot, activeTrade, fetchActiveTrade, setActiveTrade, parseTradeItems } =
    useTradeStore();

  // State to track the current trade ID for polling
  const [currentTradeId, setCurrentTradeId] = useState<string | null>(null);

  //Fetch the user inventory on component mount
  const { data: userInventory } = useFetchUserInventory();
  useEffect(() => {
    if (userInventory) {
      setUserInventory(userInventory);
    }
    // Only depends on userInventory and setter now
  }, [userInventory, setUserInventory]);

  // Fetch active trade on component mount
  useEffect(() => {
    const initializeActiveTrade = async () => {
      if (isAuthenticated) {
        await fetchActiveTrade();
        startPolling();
      }
    };

    initializeActiveTrade();
  }, [isAuthenticated, fetchActiveTrade, startPolling]);

  // Set current trade ID when active trade changes
  useEffect(() => {
    if (activeTrade) {
      setCurrentTradeId(String(activeTrade.trade.id));
    } else {
      setCurrentTradeId(null);
    }
  }, [activeTrade]);

  // Use the trade polling hook
  useTradePolling({
    tradeId: currentTradeId,
    enabled: !!currentTradeId,
  });

  const { mutate: createTrade, isLoading: isCreateTradeLoading } = useCreateTrade(
    async (responseData) => {
      // On success
      renderToast(
        'Trade created successfully',
        'Your trade has been created successfully',
        'success'
      );
      setActiveTrade({
        ...responseData,
        items: parseTradeItems(responseData.trade.items),
      });
      setActiveBot(responseData.bot);

      // Set the current trade ID for polling
      setCurrentTradeId(String(responseData.trade.id));

      onSendItemsModalOpen();
    },
    (error) => {
      // On error
      console.log(error);

      if (isAxiosError(error)) {
        const errorMessage = Array.isArray(error.response?.data.message)
          ? error.response?.data.message.join('\n')
          : error.response?.data.message;
        renderToast('Trade creation failed', errorMessage, 'error');
      } else {
        renderToast('Trade creation failed', error.message, 'error');
      }
    }
  );

  const { mutate: cancelTrade, isLoading: isCancelTradeLoading } = useCancelTrade(
    () => {
      setActiveTrade(null);
      renderToast('Trade cancelled', 'Your trade has been cancelled', 'success');
    },
    (error) => {
      console.log(error);
    }
  );
  const onStartTrade = () => {
    if (isAuthenticated) {
      createTrade({
        giveItems: selectedSendItems.map((item) => ({
          id: item.id,
          quantity: item.selectedQuantity,
        })),
        receiveItems: selectedReceiveItems.map((item) => ({
          id: item.id,
          quantity: item.selectedQuantity,
        })),
      });
    } else {
      renderToast('Unauthorized', 'Please login to start a trade', 'error');
    }
  };

  const onCancelTrade = () => {
    if (activeTrade) {
      cancelTrade();
    }
  };

  return (
    <div className="w-full h-[calc(100dvh-4rem)] relative overflow-hidden bg-[#06080DCC] bg-cover scroll-pt-36 ">
      <div className="h-full flex lg:hidden flex-col gap-2 relative">
        <TradeTabs />

        <SendItemsModal
          isDrawerOpened={isSendItemsModalOpen}
          onClose={onSendItemsModalClose}
          onOpenChange={onSendItemsModalOpen}
        />

        {isCartModalOpen && (
          <CartModal
            isOpen={isCartModalOpen}
            onCancelTrade={onCancelTrade}
            onClose={onCartModalClose}
            onOpenChange={onCartModalOpen}
            onStartTrade={onStartTrade}
          />
        )}

        <MobileStartTradeButton onPress={onCartModalOpen} />
      </div>
      <div className="hidden min-[912px]:grid min-[912px]:grid-cols-[1fr_260px_1fr] gap-5 justify-center h-full px-4 ">
        <SendTrade />
        {React.createElement(MidFilters, {
          onStartTrade: onStartTrade,
          startTradeLoading: isCreateTradeLoading,
          onCancelTrade: onCancelTrade,
          cancelTradeLoading: isCancelTradeLoading,
        })}
        <ReceiveTrade />
      </div>
    </div>
  );
}
