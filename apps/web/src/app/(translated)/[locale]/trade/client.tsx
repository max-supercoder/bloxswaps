'use client';
import { useDisclosure } from '@heroui/react';
import SendItemsModal from '@web/src/components/delivery-flow/modals/SendItemsModal';
import CartModal from '@web/src/components/trade/CartModal';
import MidFilters from '@web/src/components/trade/MidFilters';
import MobileStartTradeButton from '@web/src/components/trade/MobileStartTradeButton';
import ReceiveTrade from '@web/src/components/trade/ReceiveTrade';
import SendTrade from '@web/src/components/trade/SendTrade';
import TradeButton from '@web/src/components/trade/TradeButton';
import TradeTabs from '@web/src/components/trade/TradeTabs';
import { useAuthContext } from '@web/src/hooks/auth';
import { useProductsStore } from '@web/src/hooks/products';
import { useState } from 'react';

export default function Client() {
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
  const [activeTab, setActiveTab] = useState(0);

  const handleTabChange = (index: number) => {
    setActiveTab(index);
  };

  return (
    <div className="w-full relative overflow-hidden bg-[#06080DCC] bg-cover h-[calc(100dvh-4rem)] lg:h-full md:min-h-[calc(100dvh-4rem)] scroll-pt-36 ">
      <div className="h-full flex lg:hidden flex-col gap-2 relative">
        <TradeTabs />
        {isLoggedIn === 1 && selectedSendItems.length > 0 && selectedReceiveItems.length > 0 && (
          <MobileStartTradeButton onClick={onSendItemsModalOpen} />
        )}

        <SendItemsModal
          isDrawerOpened={isSendItemsModalOpen}
          onClose={onSendItemsModalClose}
          onOpenChange={onSendItemsModalOpen}
        />

        <CartModal
          isOpen={isCartModalOpen}
          onClose={onCartModalClose}
          onOpenChange={onCartModalOpen}
          onStartTrade={onSendItemsModalOpen}
        />

        <TradeButton onPress={onCartModalOpen} />
      </div>
      <div className="hidden min-[912px]:grid min-[912px]:grid-cols-[1fr_260px_1fr] gap-5 justify-center h-full px-4 ">
        <SendTrade />
        <MidFilters onStartTrade={onSendItemsModalOpen} />
        <ReceiveTrade />
      </div>
    </div>
  );
}
