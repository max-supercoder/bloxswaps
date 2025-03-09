'use client';
import { useDisclosure } from '@heroui/react';
import SendItemsModal from '@web/src/components/delivery-flow/modals/SendItemsModal';
import CartModal from '@web/src/components/trade/CartModal';
import MidFilters from '@web/src/components/trade/MidFilters';
import ReceiveTrade from '@web/src/components/trade/ReceiveTrade';
import SendTrade from '@web/src/components/trade/SendTrade';
import TradeButton from '@web/src/components/trade/TradeButton';
import TradeTabs from '@web/src/components/trade/TradeTabs';
import { useAuthStore } from '@web/src/stores/auth';
import { renderToast } from '@web/src/utls/toast/renderError';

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

  const { isAuthenticated } = useAuthStore();

  const onStartTrade = () => {
    if (isAuthenticated) {
      onSendItemsModalOpen();
    } else {
      renderToast('Unauthorized', 'Please login to start a trade', 'error');
      renderToast('Unauthorized', 'Please login to start a trade', 'info');
      renderToast('Unauthorized', 'Please login to start a trade', 'warning');
      renderToast('Unauthorized', 'Please login to start a trade', 'success');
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
        <MidFilters onStartTrade={onStartTrade} />
        <ReceiveTrade />
      </div>
    </div>
  );
}
