'use client';
import { Button, Tab, Tabs, useDisclosure } from '@nextui-org/react';
import SendItemsModal from '@web/src/components/delivery-flow/modals/SendItemsModal';
import Logo from '@web/src/components/header/Logo';
import MidFilters from '@web/src/components/trade/MidFilters';
import ReceiveTrade from '@web/src/components/trade/ReceiveTrade';
import SendTrade from '@web/src/components/trade/SendTrade';
import { useAuthContext } from '@web/src/hooks/auth';
import { useProductsStore } from '@web/src/hooks/products';

export default function Client() {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const { isLoggedIn } = useAuthContext();
  const { selectedSendItems, selectedReceiveItems } = useProductsStore();

  return (
    <div className="w-full relative overflow-hidden bg-[#06080DCC] bg-cover h-[calc(100dvh-4rem)]">
      <div className="h-full grid grid-rows-[68px_1fr] min-[912px]:hidden relative">
        <Tabs
          aria-label="Options"
          className="w-full "
          classNames={{
            base: 'w-full max-h-[68px] h-full !p-4 bg-dark',
            tabList: 'w-full h-full min-h-7 bg-inputColor !py-2 gap-0 rounded-md',
            panel: 'p-0 h-full',
            tab: 'w-full h-full min-h-7 p-1',
            cursor: 'bg-btn-grad rounded !text-white',
            tabContent:
              'text-center group-data-[selected=true]:text-white text-[#636F9B] text-xs font-medium font-rubik leading-tight',
          }}
          size="lg"
        >
          <Tab key="you-offer" title="You Offer">
            <SendTrade />
          </Tab>
          <Tab key="you-receive" title="You receive">
            <ReceiveTrade />
          </Tab>
        </Tabs>
        {/* mobile start trade button  */}
        {isLoggedIn === 1 && selectedSendItems.length > 0 && selectedReceiveItems.length > 0 && (
          <div className="w-full absolute min-[786px]:block z-20 bottom-0 left-0 p-4 flex items-center justify-center">
            <Button
              aria-label="start-trade"
              className="max-w-[220px] w-full m-auto py-[16px] bg-btn-grad rounded-md shadow justify-center items-center flex"
              variant="bordered"
              onClick={onOpen}
            >
              <Logo />
              <div className="text-white text-[13px] leading-4 font-semibold font-rubik">
                Start Trade
              </div>
            </Button>
          </div>
        )}

        <SendItemsModal isDrawerOpened={isOpen} onClose={onClose} onOpenChange={onOpen} />
      </div>
      <div className="hidden min-[912px]:grid min-[912px]:grid-cols-[1fr_260px_1fr] gap-5 justify-center h-full p-4">
        <SendTrade />
        <MidFilters />
        <ReceiveTrade />
      </div>
    </div>
  );
}
