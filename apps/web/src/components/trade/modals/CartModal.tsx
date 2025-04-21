import { Button, Modal, ModalBody, ModalContent, ModalHeader, Tab, Tabs } from '@heroui/react';
import ItemCard from '@web/src/components/trade/cards/ItemCard';
import { useAuthStore } from '@web/src/stores/auth';
import { SelectableItem, useProductsStore } from '@web/src/stores/products';
import { useTradeStore } from '@web/src/stores/trade';
import { TrendingUp } from 'lucide-react';
import React, { Key, memo, useCallback, useMemo } from 'react';
import { FaBoxOpen, FaTrash } from 'react-icons/fa';

interface CartModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenChange: () => void;
  onStartTrade: () => void;
  onCancelTrade: () => void;
}

const EmptyState = memo(function EmptyState({ message }: { message: string }) {
  return (
    <div className="h-full w-full flex flex-col items-center justify-center space-y-4">
      <FaBoxOpen className="text-6xl text-gray-400" />
      <p className="text-white text-xl font-semibold  leading-tight">No Items Selected</p>
      <p className="text-gray-400 text-sm font-medium  leading-tight text-center max-w-xs">
        {message}
      </p>
    </div>
  );
});

const ItemGrid = memo(function ItemGrid({
  items,
  onItemClick,
  isRight,
}: {
  items: SelectableItem[];
  onItemClick: (item: SelectableItem) => void;
  isRight: boolean;
}) {
  return (
    <div className="h-full w-full grid grid-cols-[repeat(auto-fill,minmax(6rem,_1fr))] [grid-auto-rows:8rem] items-center gap-1 justify-center p-2">
      {items.map((item) => (
        <ItemCard
          key={item.id}
          isInOffer={true}
          isRight={isRight}
          item={item}
          quantity={item.selectedQuantity}
          onClick={() => onItemClick(item)}
        />
      ))}
    </div>
  );
});

const CartModal = function CartModal({
  isOpen,
  onClose,
  onOpenChange,
  onStartTrade,
  onCancelTrade,
}: CartModalProps) {
  const {
    selectedSendItems,
    selectedReceiveItems,
    removeItemFromSelectedSendItems,
    removeItemFromSelectedReceiveItems,
    clearSelectedSendItems,
    clearSelectedReceiveItems,
  } = useProductsStore();

  const { isAuthenticated } = useAuthStore();
  const { activeTrade } = useTradeStore();
  const hasActiveTrade = !!activeTrade;

  const [selectedTab, setSelectedTab] = React.useState<string | null>(null);

  const clearSelectedItems = useCallback(() => {
    if (hasActiveTrade) return; // Don't allow clearing items during an active trade

    if (selectedTab === 'you-offer') {
      clearSelectedSendItems();
    } else if (selectedTab === 'you-receive') {
      clearSelectedReceiveItems();
    }
  }, [selectedTab, clearSelectedSendItems, clearSelectedReceiveItems, hasActiveTrade]);

  const modalClassNames = useMemo(
    () => ({
      closeButton: 'right-2 top-2 h-10 w-10 text-3xl',
      base: 'bg-dark/50',
    }),
    []
  );

  const tabsClassNames = useMemo(
    () => ({
      base: 'w-full h-10 !p-0 bg-dark rounded-md',
      tabList: 'w-full h-full min-h-7 bg-inputColor gap-0 rounded-md',
      panel: 'p-0 h-full',
      tab: 'w-full h-full min-h-7 p-1',
      cursor: 'bg-btn-grad rounded !text-white',
      tabContent:
        'text-center group-data-[selected=true]:text-white text-[#636F9B] text-xs font-medium  leading-tight',
    }),
    []
  );

  const isClearButtonDisabled = useMemo(
    () =>
      hasActiveTrade || // Disable if there's an active trade
      (selectedTab === 'you-offer'
        ? selectedSendItems.length === 0
        : selectedReceiveItems.length === 0),
    [selectedTab, selectedSendItems.length, selectedReceiveItems.length, hasActiveTrade]
  );

  const handleSelectionChange = useCallback((key: Key) => {
    setSelectedTab(key as string);
  }, []);

  return (
    <Modal
      backdrop="blur"
      classNames={modalClassNames}
      isOpen={isOpen}
      size="full"
      onClose={onClose}
      onOpenChange={onOpenChange}
    >
      <ModalContent className="h-full w-full">
        <ModalHeader>Cart</ModalHeader>
        <ModalBody className="h-full w-full">
          <Tabs
            aria-label="Cart"
            className="w-full"
            classNames={tabsClassNames}
            size="lg"
            onSelectionChange={handleSelectionChange}
          >
            <Tab key="you-offer" title="Your Offer">
              {selectedSendItems.length > 0 ? (
                <ItemGrid
                  isRight={false}
                  items={selectedSendItems}
                  onItemClick={removeItemFromSelectedSendItems}
                />
              ) : (
                <EmptyState message="Add some items to your offer to start trading!" />
              )}
            </Tab>
            <Tab key="you-receive" title="You Receive">
              {selectedReceiveItems.length > 0 ? (
                <ItemGrid
                  isRight={true}
                  items={selectedReceiveItems}
                  onItemClick={removeItemFromSelectedReceiveItems}
                />
              ) : (
                <EmptyState message="Choose the items you want to receive from us!" />
              )}
            </Tab>
          </Tabs>
          <div className="w-full grid grid-cols-3 gap-1">
            <Button
              className={`w-full bg-btn-grad saturate-0 text-white rounded-md ${hasActiveTrade ? 'opacity-50 cursor-not-allowed' : ''}`}
              isDisabled={isClearButtonDisabled}
              onPress={clearSelectedItems}
            >
              <FaTrash className="text-md" />
              Clear
            </Button>
            <Button
              className={`w-full bg-btn-grad text-white col-span-2 rounded-md ${
                isAuthenticated ? 'bg-btn-grad' : 'bg-gray-500'
              }`}
              onPress={onStartTrade}
            >
              <TrendingUp className="text-sm" />
              Start Trade
            </Button>
          </div>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
};

export default CartModal;
