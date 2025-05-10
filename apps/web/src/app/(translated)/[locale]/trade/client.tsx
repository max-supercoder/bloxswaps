'use client';
import { addToast, useDisclosure } from '@heroui/react';
import { InventoryItem } from '@web/src/@types/api.responses';
import MidFilters from '@web/src/components/trade/filters/MidFilters';
import ReceiveTrade from '@web/src/components/trade/grids/ReceiveTrade';
import SendTrade from '@web/src/components/trade/grids/SendTrade';
import MobileStartTradeButton from '@web/src/components/trade/MobileStartTradeButton';
import MobileTradeBottomNav from '@web/src/components/trade/MobileTradeBottomNav';
import TradeTabs from '@web/src/components/trade/MobileTradeTabs';
import CartModal from '@web/src/components/trade/modals/CartModal';
import JoinTradeLobbyModal from '@web/src/components/trade/modals/JoinTradeLobbyModal';
import ViewTradeModal from '@web/src/components/trade/modals/ViewTradeModal';
import { useFetchUserInventory } from '@web/src/hooks/useInventory';
import { useInventoryRequestPolling } from '@web/src/hooks/useInventoryRequestPolling';
import { useIsMobile } from '@web/src/hooks/useIsMobile';
import { useCancelTrade, useCreateTrade } from '@web/src/hooks/useTrade';
import { useTradePolling } from '@web/src/hooks/useTradePolling';
import { useAuthStore } from '@web/src/stores/auth';
import { useInventoryStore } from '@web/src/stores/inventory';
import { useProductsStore } from '@web/src/stores/products';
import { useTradeStore } from '@web/src/stores/trade';
import { isAxiosError } from 'axios';
import React, { useCallback, useEffect } from 'react';

interface ClientProps {
  items: InventoryItem[];
}

export default function Client(props: ClientProps) {
  const { items } = props;

  const { setSiteInventory, setUserInventory } = useInventoryStore();
  const { startPolling: startTradePolling } = useTradePolling();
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
    isOpen: isJoinTradeLobbyModalOpen,
    onOpen: onJoinTradeLobbyModalOpen,
    onClose: onJoinTradeLobbyModalClose,
  } = useDisclosure();

  const {
    isOpen: isCartModalOpen,
    onOpen: onCartModalOpen,
    onClose: onCartModalClose,
  } = useDisclosure();

  const {
    isOpen: isViewTradeModalOpen,
    onOpen: onViewTradeModalOpen,
    onClose: onViewTradeModalClose,
  } = useDisclosure();

  const { isAuthenticated, openLoginModal } = useAuthStore();
  const { startPolling } = useInventoryRequestPolling();
  const { selectedReceiveItems, selectedSendItems } = useProductsStore();
  const { setActiveBot, activeTrade, fetchActiveTrade, setActiveTrade, parseTradeItems } =
    useTradeStore();

  const isMobile = useIsMobile();

  //Fetch the user inventory on component mount
  const { data: userInventory } = useFetchUserInventory();
  useEffect(() => {
    if (userInventory) {
      setUserInventory(userInventory);
    }
    // Only depends on userInventory and setter now
  }, [userInventory]);

  const initializePolling = useCallback(async () => {
    await fetchActiveTrade();
    startPolling();
    startTradePolling();
  }, [fetchActiveTrade, startPolling, startTradePolling]);
  // Fetch active trade on component mount
  useEffect(() => {
    const initializeActiveTrade = () => {
      if (isAuthenticated) {
        initializePolling();
      }
    };

    initializeActiveTrade();
    // adding the initializeActiveTrade function to the dependency array causes an infinite loop therefore it is not included
  }, [isAuthenticated]);

  const { mutate: createTrade, isLoading: isCreateTradeLoading } = useCreateTrade(
    async (responseData) => {
      // On success
      addToast({
        title: 'Trade created successfully',
        description: 'Your trade has been created successfully',
        color: 'success',
      });
      setActiveTrade({
        ...responseData,
        items: parseTradeItems(responseData.trade.items),
      });
      setActiveBot(responseData.bot);

      onJoinTradeLobbyModalOpen();
    },
    (error) => {
      // On error
      console.log(error);

      if (isAxiosError(error)) {
        const errorMessage = Array.isArray(error.response?.data.message)
          ? error.response?.data.message.join('\n')
          : error.response?.data.message;
        addToast({
          title: 'Trade creation failed',
          description: errorMessage,
          color: 'danger',
        });
      } else {
        addToast({
          title: 'Trade creation failed',
          description: error.message,
          color: 'danger',
        });
      }
    }
  );

  const { mutate: cancelTrade, isLoading: isCancelTradeLoading } = useCancelTrade(
    () => {
      setActiveTrade(null);
      addToast({
        title: 'Trade cancelled',
        description: 'Your trade has been cancelled',
        color: 'foreground',
      });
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
      openLoginModal();
    }
  };

  const onCancelTrade = () => {
    if (activeTrade) {
      cancelTrade();
    }
  };

  return (
    <div
      className="w-full h-[calc(100dvh-4rem)] relative overflow-hidden bg-[#06080DCC] bg-cover scroll-pt-36"
      style={{
        // this is to enable GPU acceleration for the page on Safari
        transform: 'translate3d(0, 0, 0)',
      }}
    >
      {/* Mobile View */}
      <div className="h-full flex min-[1367px]:hidden flex-col gap-2 relative">
        {/* Add a loading indicator */}
        <TradeTabs />
        {/* Render modals if needed */}
        {!activeTrade && <MobileStartTradeButton openCartModal={onCartModalOpen} />}

        {isMobile && (
          <>
            {isCartModalOpen && (
              <CartModal
                isOpen={isCartModalOpen}
                onCancelTrade={onCancelTrade}
                onClose={onCartModalClose}
                onOpenChange={onCartModalOpen}
                onStartTrade={onStartTrade}
              />
            )}
            {isViewTradeModalOpen && (
              <ViewTradeModal
                isOpen={isViewTradeModalOpen}
                receiveItems={selectedReceiveItems}
                sendItems={selectedSendItems}
                onClose={onViewTradeModalClose}
              />
            )}
          </>
        )}
        {/* Active Trade Bottom Navigation for Mobile */}
        {activeTrade && (
          <MobileTradeBottomNav
            isCancelLoading={isCancelTradeLoading}
            itemCount={selectedReceiveItems.length + selectedSendItems.length}
            onCancelTrade={onCancelTrade}
            onJoinTrade={onJoinTradeLobbyModalOpen}
            onViewTrade={onViewTradeModalOpen}
          />
        )}
      </div>

      {/* Desktop View */}
      {!isMobile && (
        <div className="grid grid-cols-[1fr_260px_1fr] gap-5 justify-center h-full px-4 ">
          {/* Add a loading indicator */}
          <SendTrade />
          {React.createElement(MidFilters, {
            onJoinTradeLobbyModalOpen: onJoinTradeLobbyModalOpen,
            onStartTrade: onStartTrade,
            startTradeLoading: isCreateTradeLoading,
            onCancelTrade: onCancelTrade,
            cancelTradeLoading: isCancelTradeLoading,
          })}
          <ReceiveTrade />
        </div>
      )}
      {/* Render JoinTradeLobbyModal outside conditional rendering so it's available for both mobile and desktop */}
      <JoinTradeLobbyModal
        isDrawerOpened={isJoinTradeLobbyModalOpen}
        onClose={onJoinTradeLobbyModalClose}
        onOpenChange={onJoinTradeLobbyModalOpen}
      />
    </div>
  );
}
