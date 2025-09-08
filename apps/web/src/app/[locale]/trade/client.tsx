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
import CreatorProgressPopover from '@web/src/components/trade/referral/CreatorProgressPopover';
import CodeRedemptionModal from '@web/src/components/ui/modals/CodeRedemptionModal';
import { useActiveInventoryRequestQuery } from '@web/src/hooks/useActiveInventoryRequestQuery';
import { useActiveTradeQuery } from '@web/src/hooks/useActiveTradeQuery';
import { useDeviceType } from '@web/src/hooks/useDeviceType';
import { useInventoryRequestPolling } from '@web/src/hooks/useInventoryRequestPolling';
import { useCancelTrade, useCreateTrade } from '@web/src/hooks/useTrade';
import { useTradePolling } from '@web/src/hooks/useTradePolling';
import { useAuthStore } from '@web/src/stores/auth';
import { useInventoryStore } from '@web/src/stores/inventory';
import { useProductsStore } from '@web/src/stores/products';
import { useReferralStore } from '@web/src/stores/referral';
import { useTradeStore } from '@web/src/stores/trade';
import { isAxiosError } from 'axios';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo } from 'react';

interface ClientProps {
  items: InventoryItem[];
  userInventory: InventoryItem[];
}

export default function Client(props: ClientProps) {
  const { items, userInventory: initialUserInventory } = props;
  const t = useTranslations();
  const searchParams = useSearchParams();
  const refCode = searchParams.get('ref');

  const {
    isModalOpen: isReferralModalOpen,
    code: referralCode,
    openModal: openReferralModal,
    closeModal: closeReferralModal,
    setCode: setReferralCode,
    submitCode: submitReferralCode,
  } = useReferralStore();

  const { isAuthenticated, openLoginModal, isInitialized, isLoading } = useAuthStore();
  const { setSiteInventory, setUserInventory } = useInventoryStore();
  const { startPolling: startTradePolling } = useTradePolling();
  const { startPolling: startInventoryRequestPolling } = useInventoryRequestPolling();

  useActiveInventoryRequestQuery();

  useEffect(() => {
    // Wait until auth state is fully initialized and not in a loading transition.
    if (!isInitialized || isLoading || !refCode) {
      return;
    }

    if (isAuthenticated) {
      openReferralModal(refCode);
    } else {
      openLoginModal();
    }
  }, [refCode, isAuthenticated, isInitialized, isLoading, openReferralModal, openLoginModal]);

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

  const { selectedReceiveItems, selectedSendItems } = useProductsStore();
  const { activeTrade, setActiveTrade, setActiveBot } = useTradeStore();

  useActiveTradeQuery();

  const deviceType = useDeviceType();
  const isMobileOrTablet = deviceType === 'mobile' || deviceType === 'tablet';
  const isDesktop = deviceType === 'desktop';
  const receiveItems = useMemo(
    () => items.filter((i) => i.availableQuantity > 0).filter((i) => i.currentPrices.sellPrice),
    [items]
  );

  //Fetch the user inventory on component mount
  useEffect(() => {
    setUserInventory(initialUserInventory);
  }, [initialUserInventory, setUserInventory]);

  const { mutate: createTrade, isLoading: isCreateTradeLoading } = useCreateTrade(
    async (responseData) => {
      // On success
      addToast({
        title: t('PAGES.TRADE.CREATE.SUCCESS.TITLE'),
        description: t('PAGES.TRADE.CREATE.SUCCESS.DESCRIPTION'),
        color: 'success',
      });
      setActiveTrade(responseData);
      setActiveBot(responseData.bot);
      startTradePolling();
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
          title: t('PAGES.TRADE.CREATE.ERROR.TITLE'),
          description: errorMessage,
          color: 'danger',
        });
      } else {
        addToast({
          title: t('PAGES.TRADE.CREATE.ERROR.GENERIC.TITLE'),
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
        title: t('PAGES.TRADE.CANCEL.SUCCESS.TITLE'),
        description: t('PAGES.TRADE.CANCEL.SUCCESS.DESCRIPTION'),
        color: 'foreground',
      });
    },
    (error) => {
      console.log(error);
      addToast({
        title: t('PAGES.TRADE.CANCEL.ERROR.TITLE'),
        description: t('PAGES.TRADE.CANCEL.ERROR.GENERIC.DESCRIPTION'),
        color: 'danger',
      });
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

  // const onCancelTrade = () => {
  //   if (activeTrade) {
  //     cancelTrade();
  //   }
  // };

  const handleSubmitReferralCode = async () => {
    try {
      await submitReferralCode();
      closeReferralModal();
      addToast({
        title: t('REFERRAL.SUCCESS.TITLE'),
        description: t('REFERRAL.SUCCESS.DESCRIPTION'),
        color: 'success',
      });
    } catch (error) {
      if (isAxiosError(error)) {
        const errorMessage = Array.isArray(error.response?.data.message)
          ? error.response?.data.message.join('\n')
          : error.response?.data.message;
        addToast({
          title: t('REFERRAL.ERROR.TITLE'),
          description: errorMessage,
          color: 'danger',
        });
      } else {
        addToast({
          title: t('REFERRAL.ERROR.TITLE'),
          description: t('REFERRAL.ERROR.DESCRIPTION'),
          color: 'danger',
        });
      }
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
      {isMobileOrTablet && (
        // Mobile/Tablet View
        <div className="h-full flex flex-col gap-2 relative lg:hidden">
          <TradeTabs
            receiveItems={receiveItems}
            siteItems={items}
            userItems={initialUserInventory}
            onStartInventorySync={startInventoryRequestPolling}
          />
          {!activeTrade && <MobileStartTradeButton openCartModal={onCartModalOpen} />}
          {isCartModalOpen && (
            <CartModal
              isOpen={isCartModalOpen}
              // onCancelTrade={onCancelTrade}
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
          {activeTrade && (
            <MobileTradeBottomNav
              itemCount={selectedReceiveItems.length + selectedSendItems.length}
              onJoinTrade={onJoinTradeLobbyModalOpen}
              onViewTrade={onViewTradeModalOpen}
            />
          )}
        </div>
      )}
      {isDesktop && (
        // Desktop View
        <div className="grid grid-cols-[1fr_260px_1fr] gap-5 justify-center h-full px-4">
          <SendTrade
            siteItems={items}
            userItems={initialUserInventory}
            onStartInventorySync={startInventoryRequestPolling}
          />
          <MidFilters
            startTradeLoading={isCreateTradeLoading}
            onJoinTradeLobbyModalOpen={onJoinTradeLobbyModalOpen}
            onStartTrade={onStartTrade}
          />
          <ReceiveTrade items={receiveItems} />
        </div>
      )}

      {/* Creator Progress Popover - Always present for logged-in users */}
      <CreatorProgressPopover />

      {/* Common modal for both views */}
      <CodeRedemptionModal
        code={referralCode}
        isOpen={isReferralModalOpen}
        onClose={closeReferralModal}
        onCodeChange={setReferralCode}
        onSubmit={handleSubmitReferralCode}
      />
      <JoinTradeLobbyModal
        isDrawerOpened={isJoinTradeLobbyModalOpen}
        onClose={onJoinTradeLobbyModalClose}
        onOpenChange={onJoinTradeLobbyModalOpen}
      />
    </div>
  );
}
