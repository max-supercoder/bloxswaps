'use client';
import { useDisclosure } from '@heroui/react';
import { InventoryItem } from '@web/src/@types/api.responses';
import SendItemsModal from '@web/src/components/delivery-flow/modals/SendItemsModal';
import CartModal from '@web/src/components/trade/CartModal';
import MidFilters from '@web/src/components/trade/MidFilters';
import ReceiveTrade from '@web/src/components/trade/ReceiveTrade';
import SendTrade from '@web/src/components/trade/SendTrade';
import TradeButton from '@web/src/components/trade/TradeButton';
import TradeTabs from '@web/src/components/trade/TradeTabs';
import { useCreateTrade } from '@web/src/hooks/useTrade';
import { useTradePolling } from '@web/src/hooks/useTradePolling';
import { useAuthStore } from '@web/src/stores/auth';
import { useInventoryStore } from '@web/src/stores/inventory';
import { useProductsStore } from '@web/src/stores/products';
import { useTradeStore } from '@web/src/stores/trade';
import { renderToast } from '@web/src/utils/toast/renderError';
import { isAxiosError } from 'axios';
import React, { useEffect, useState } from 'react';

interface ClientProps {
  inventory: InventoryItem[];
  userInventory: InventoryItem[];
}

export default function Client(props: ClientProps) {
  const { inventory, userInventory } = props;

  const { setSiteInventory, setUserInventory } = useInventoryStore();
  useEffect(() => {
    setSiteInventory(inventory);
    setUserInventory(userInventory);
  }, [inventory, userInventory, setSiteInventory, setUserInventory]);

  const { setAllReceiveItems } = useProductsStore();

  useEffect(() => {
    setAllReceiveItems(inventory);
  }, [inventory, setAllReceiveItems]);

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
  const { selectedReceiveItems, selectedSendItems } = useProductsStore();
  const { setActiveBot, activeTrade, fetchActiveTrade } = useTradeStore();

  // State to track the current trade ID for polling
  const [currentTradeId, setCurrentTradeId] = useState<string | null>(null);

  // Fetch active trade on component mount
  useEffect(() => {
    const initializeActiveTrade = async () => {
      if (isAuthenticated) {
        await fetchActiveTrade();
      }
    };

    initializeActiveTrade();
  }, [isAuthenticated, fetchActiveTrade]);

  // Set current trade ID when active trade changes
  useEffect(() => {
    if (activeTrade) {
      setCurrentTradeId(String(activeTrade.id));
    } else {
      setCurrentTradeId(null);
    }
  }, [activeTrade]);

  // Use the trade polling hook
  useTradePolling({
    tradeId: currentTradeId,
    enabled: !!currentTradeId,
  });

  const { mutate: createTrade, isLoading } = useCreateTrade(
    async (data) => {
      // On success
      renderToast(
        'Trade created successfully',
        'Your trade has been created successfully',
        'success'
      );
      setActiveBot(data.data.bot);

      // Set the current trade ID for polling
      setCurrentTradeId(String(data.data.trade.id));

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

  const onStartTrade = () => {
    if (isAuthenticated) {
      console.log({
        giveItems: selectedSendItems.map((item) => ({
          id: item.itemDetails.id,
          quantity: item.quantity,
        })),
        receiveItems: selectedReceiveItems.map((item) => ({
          id: item.itemDetails.id,
          quantity: item.quantity,
        })),
      });
      createTrade({
        giveItems: selectedSendItems.map((item) => ({
          id: item.itemDetails.id,
          quantity: item.quantity,
        })),
        receiveItems: selectedReceiveItems.map((item) => ({
          id: item.itemDetails.id,
          quantity: item.quantity,
        })),
      });
    } else {
      renderToast('Unauthorized', 'Please login to start a trade', 'error');
    }
  };

  return (
    <div className="w-full h-full relative overflow-hidden bg-[#06080DCC] bg-cover scroll-pt-36 ">
      <div className="h-full flex lg:hidden flex-col gap-2 relative">
        <TradeTabs />

        <SendItemsModal
          isDrawerOpened={isSendItemsModalOpen}
          onClose={onSendItemsModalClose}
          onOpenChange={onSendItemsModalOpen}
        />

        <CartModal
          isOpen={isCartModalOpen}
          onClose={onCartModalClose}
          onOpenChange={onCartModalOpen}
          onStartTrade={onStartTrade}
        />

        <TradeButton onPress={onCartModalOpen} />
      </div>
      <div className="hidden min-[912px]:grid min-[912px]:grid-cols-[1fr_260px_1fr] gap-5 justify-center h-full px-4 ">
        <SendTrade />
        {React.createElement(MidFilters, {
          onStartTrade: onStartTrade,
          startTradeLoading: isLoading,
        })}
        <ReceiveTrade />
      </div>
    </div>
  );
}
