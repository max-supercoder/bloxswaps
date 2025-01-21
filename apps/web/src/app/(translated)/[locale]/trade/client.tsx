'use client';
import { useDisclosure } from '@nextui-org/react';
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

  return (
    <div className="w-full relative overflow-hidden bg-[#06080DCC] bg-cover h-[calc(100dvh-4rem)]">
      <div className="h-full grid grid-rows-[68px_1fr] min-[912px]:hidden relative">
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
      <div className="hidden min-[912px]:grid min-[912px]:grid-cols-[1fr_260px_1fr] gap-5 justify-center h-full p-4">
        <SendTrade />
        <MidFilters onStartTrade={onSendItemsModalOpen} />
        <ReceiveTrade />
      </div>
    </div>
  );
}
