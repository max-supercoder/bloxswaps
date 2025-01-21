'use client';
import { Selection, useDisclosure } from '@nextui-org/react';
import MobileStartTradeButton from '@web/src/components/trade/MobileStartTradeButton';
import TradeButton from '@web/src/components/trade/TradeButton';
import TradeTabs from '@web/src/components/trade/TradeTabs';
import { useAuthContext } from '@web/src/hooks/auth';
import { useProductsStore } from '@web/src/hooks/products';
import dynamic from 'next/dynamic';
import { Suspense, memo, useCallback, useState } from 'react';

const SendItemsModalDynamic = dynamic(
  () => import('@web/src/components/delivery-flow/modals/SendItemsModal'),
  {
    ssr: false,
    loading: () => null,
  }
);

const CartModalDynamic = dynamic(() => import('@web/src/components/trade/CartModal'), {
  ssr: false,
  loading: () => null,
});

const SendTradeDynamic = dynamic(() => import('@web/src/components/trade/SendTrade'), {
  ssr: false,
  loading: () => <div className="w-full h-full bg-dark/50 animate-pulse rounded-lg" />,
});

const ReceiveTradeDynamic = dynamic(() => import('@web/src/components/trade/ReceiveTrade'), {
  ssr: false,
  loading: () => <div className="w-full h-full bg-dark/50 animate-pulse rounded-lg" />,
});

const MidFiltersDynamic = dynamic(() => import('@web/src/components/trade/MidFilters'), {
  ssr: false,
  loading: () => <div className="w-full h-full bg-dark/50 animate-pulse rounded-lg" />,
});

const Client = memo(function Client() {
  const [activeTab, setActiveTab] = useState<Selection>(new Set(['send']));
  const [preloadedComponents, setPreloadedComponents] = useState({
    send: false,
    receive: false,
  });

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

  const { isLoggedIn } = useAuthContext();
  const { selectedSendItems, selectedReceiveItems } = useProductsStore();

  const showMobileTradeButton =
    isLoggedIn === 1 && selectedSendItems.length > 0 && selectedReceiveItems.length > 0;

  // Preload the opposite tab content when user hovers over tab
  const handleTabHover = useCallback((tab: string) => {
    setPreloadedComponents((prev) => ({ ...prev, [tab]: true }));
  }, []);

  // Get the current active tab key
  const currentTab = Array.from(activeTab)[0] as string;

  return (
    <div className="w-full relative overflow-hidden bg-[#06080DCC] bg-cover h-[calc(100dvh-4rem)]">
      {/* Mobile Layout */}
      <div className="h-full grid grid-rows-[68px_1fr] min-[912px]:hidden relative">
        <TradeTabs activeTab={activeTab} onTabChange={setActiveTab} onTabHover={handleTabHover} />

        {showMobileTradeButton && <MobileStartTradeButton onClick={onSendItemsModalOpen} />}

        {/* Modals */}
        {isSendItemsModalOpen && (
          <SendItemsModalDynamic
            isDrawerOpened={isSendItemsModalOpen}
            onClose={onSendItemsModalClose}
            onOpenChange={onSendItemsModalOpen}
          />
        )}

        {isCartModalOpen && (
          <CartModalDynamic
            isOpen={isCartModalOpen}
            onClose={onCartModalClose}
            onOpenChange={onCartModalOpen}
            onStartTrade={onSendItemsModalOpen}
          />
        )}

        <TradeButton onPress={onCartModalOpen} />

        {/* Preload inactive tab content */}
        {preloadedComponents.receive && currentTab === 'send' && (
          <div className="hidden">
            <ReceiveTradeDynamic />
          </div>
        )}
        {preloadedComponents.send && currentTab === 'receive' && (
          <div className="hidden">
            <SendTradeDynamic />
          </div>
        )}
      </div>

      {/* Desktop Layout */}
      <div className="hidden min-[912px]:grid min-[912px]:grid-cols-[1fr_260px_1fr] gap-5 justify-center h-full p-4">
        <Suspense fallback={<div className="w-full h-full bg-dark/50 animate-pulse rounded-lg" />}>
          <SendTradeDynamic />
        </Suspense>
        <Suspense fallback={<div className="w-full h-full bg-dark/50 animate-pulse rounded-lg" />}>
          <MidFiltersDynamic onStartTrade={onSendItemsModalOpen} />
        </Suspense>
        <Suspense fallback={<div className="w-full h-full bg-dark/50 animate-pulse rounded-lg" />}>
          <ReceiveTradeDynamic />
        </Suspense>
      </div>
    </div>
  );
});

export default Client;
