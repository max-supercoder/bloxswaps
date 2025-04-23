import { Button, Modal, ModalBody, ModalContent, ModalHeader } from '@heroui/react';
import Logo3D from '@web/public/images/tradeArrows.png';
import ItemCard from '@web/src/components/trade/cards/ItemCard';
import AnimatedNumber from '@web/src/components/ui/common/AnimatedNumber';
import CoinIcon from '@web/src/components/ui/icons/CoinIcon';
import { useTradeCalculations } from '@web/src/hooks/useTradeCalculations';
import { useAuthStore } from '@web/src/stores/auth';
import { SelectableItem, useProductsStore } from '@web/src/stores/products';
import { useTradeStore } from '@web/src/stores/trade';
import Decimal from 'decimal.js';
import { TrendingUp } from 'lucide-react';
import Image from 'next/image';
import React, { memo, useCallback, useMemo, useState } from 'react';
import { FaBoxOpen, FaTrash } from 'react-icons/fa';
import { PiHandTapDuotone } from 'react-icons/pi';

interface CartModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenChange: () => void;
  onStartTrade: () => void;
  onCancelTrade: () => void;
}

const EmptyState = memo(function EmptyState({ message }: { message: string }) {
  return (
    <div className="h-full w-full flex flex-col items-center justify-center space-y-2">
      <div>
        <FaBoxOpen className="text-6xl text-gray-400" />
      </div>
      <p className="text-white text-xl font-semibold leading-tight">No Items Selected</p>
      <p className="text-gray-400 text-sm font-medium leading-tight text-center max-w-xs">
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
        <div key={item.id} className="h-full">
          <ItemCard
            isInOffer={true}
            isRight={isRight}
            item={item}
            quantity={item.selectedQuantity}
            onClick={() => onItemClick(item)}
          />
        </div>
      ))}
    </div>
  );
});

interface TabValueProps {
  title: string;
  value: Decimal;
  count: number;
  color: string;
}

const TabValue = memo(function TabValue({ title, value, count, color }: TabValueProps) {
  return (
    <div className="flex flex-col items-center">
      <div className="text-inherit">{title}</div>
      <div className="flex items-center gap-1 text-[10px] font-medium">
        <CoinIcon height={9} width={9} />
        <span>{value.toFixed(2)}</span>
        <span className="px-1 rounded-full text-[8px] bg-gray-700 text-white">{count}</span>
      </div>
    </div>
  );
});

interface TooltipContentProps {
  siteBalance: Decimal;
  amountNeeded: Decimal;
  giveItemsValue: Decimal;
  receiveItemsValue: Decimal;
  netTradeValue: Decimal;
  siteBalanceAfterTrade: Decimal;
  onClose?: () => void;
}

const TooltipContent = ({
  siteBalance,
  amountNeeded,
  giveItemsValue,
  receiveItemsValue,
  netTradeValue,
  siteBalanceAfterTrade,
  onClose,
}: TooltipContentProps) => {
  const isTradeEligible = amountNeeded.isZero();
  const netValueColor = netTradeValue.isPositive()
    ? 'text-green-400'
    : netTradeValue.isNegative()
      ? 'text-red-400'
      : 'text-gray-400';

  return (
    <div className="flex flex-col gap-1.5 p-2 text-xs text-white rounded shadow-lg w-full max-w-xs">
      {/* Items Values */}
      <div className="flex justify-between items-center gap-2">
        <span>Your Offer:</span>
        <span className="font-semibold flex items-center gap-1">
          <CoinIcon height={12} width={12} />
          {giveItemsValue.toFixed(2)}
        </span>
      </div>
      <div className="flex justify-between items-center gap-2">
        <span>You Receive:</span>
        <span className="font-semibold flex items-center gap-1">
          <CoinIcon height={12} width={12} />
          {receiveItemsValue.toFixed(2)}
        </span>
      </div>

      {/* Net Trade Value */}
      <div className={`flex justify-between items-center gap-2 ${netValueColor}`}>
        <span>Net Items Value:</span>
        <span className="font-semibold flex items-center gap-1">
          <CoinIcon height={12} width={12} />
          {/* Show + sign for positive values */}
          {netTradeValue.isPositive() ? '+' : ''}
          {netTradeValue.toFixed(2)}
        </span>
      </div>

      <hr className="border-gray-600 my-1" />

      {/* Balance Info */}
      <div className="flex justify-between items-center gap-2">
        <span>Current Balance:</span>
        <span className="font-semibold flex items-center gap-1">
          <CoinIcon height={12} width={12} />
          {siteBalance.toFixed(2)}
        </span>
      </div>

      {/* Outcome */}
      {isTradeEligible ? (
        <div className="flex justify-between items-center gap-2 text-green-400">
          <span>Balance After:</span>
          <span className="font-semibold flex items-center gap-1">
            <CoinIcon height={12} width={12} />
            {siteBalanceAfterTrade.toFixed(2)}
          </span>
        </div>
      ) : (
        <div className="flex justify-between items-center gap-2 text-red-400">
          <span>Deposit Needed:</span>
          <span className="font-semibold flex items-center gap-1">
            <CoinIcon height={12} width={12} />
            {amountNeeded.toFixed(2)}
          </span>
        </div>
      )}

      {onClose && (
        <Button
          className="w-full mt-2 bg-btn-grad text-white rounded-md"
          size="sm"
          onPress={onClose}
        >
          Close
        </Button>
      )}
    </div>
  );
};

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
  const hasItems = selectedSendItems.length > 0 || selectedReceiveItems.length > 0;

  const {
    siteBalance,
    giveItemsValue,
    receiveItemsValue,
    netTradeValue,
    siteBalanceAfterTrade,
    amountNeeded,
  } = useTradeCalculations();

  const isTradeEligible = useMemo(() => amountNeeded.isZero(), [amountNeeded]);
  const displayValue = useMemo(() => {
    return isTradeEligible ? siteBalanceAfterTrade : amountNeeded;
  }, [isTradeEligible, siteBalanceAfterTrade, amountNeeded]);

  const labelText = useMemo(() => {
    return isTradeEligible ? 'Balance after trade' : 'Needed for trade';
  }, [isTradeEligible]);

  const [selectedTab, setSelectedTab] = React.useState<string>('you-offer');

  const yourOfferTabTitle = useMemo(
    () => (
      <TabValue
        color=""
        count={selectedSendItems.length}
        title="Your Offer"
        value={giveItemsValue}
      />
    ),
    [giveItemsValue, selectedSendItems.length]
  );

  const youReceiveTabTitle = useMemo(
    () => (
      <TabValue
        color=""
        count={selectedReceiveItems.length}
        title="You Receive"
        value={receiveItemsValue}
      />
    ),
    [receiveItemsValue, selectedReceiveItems.length]
  );

  const clearSelectedItems = useCallback(() => {
    if (hasActiveTrade) return;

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

  const isClearButtonDisabled = useMemo(
    () =>
      hasActiveTrade ||
      (selectedTab === 'you-offer'
        ? selectedSendItems.length === 0
        : selectedReceiveItems.length === 0),
    [selectedTab, selectedSendItems.length, selectedReceiveItems.length, hasActiveTrade]
  );

  const [showDetailsModal, setShowDetailsModal] = useState(false);

  return (
    <Modal
      disableAnimation
      backdrop="transparent"
      classNames={modalClassNames}
      isDismissable={false}
      isOpen={isOpen}
      size="full"
      onClose={onClose}
      onOpenChange={onOpenChange}
    >
      <ModalContent className="h-full w-full bg-dark">
        <ModalHeader>
          <div className="flex justify-between items-center">
            <span>Cart</span>
            {hasItems && (
              <div className="flex items-center gap-2 ml-4">
                <div
                  className={`text-xs px-2 py-1 rounded-full flex items-center gap-1 ${netTradeValue.isPositive() ? 'bg-green-900/50 text-green-400' : netTradeValue.isZero() ? 'bg-gray-700 text-gray-300' : 'bg-red-900/50 text-red-400'}`}
                >
                  <span className="text-gray-400 mr-0.5">Net:</span>
                  <CoinIcon height={10} width={10} />
                  <span className="font-semibold">
                    {netTradeValue.isPositive() ? '+' : ''}
                    {netTradeValue.toFixed(2)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </ModalHeader>
        <ModalBody className="h-full w-full flex flex-col">
          <div className="flex-grow flex flex-col overflow-hidden">
            <div className="w-full min-h-7 flex bg-inputColor rounded-md mb-1">
              <button
                className={`flex-1 h-full min-h-7 p-1 rounded transition-colors duration-150 ease-in-out relative ${selectedTab === 'you-offer' ? 'text-white' : 'text-[#636F9B]'}`}
                onClick={() => setSelectedTab('you-offer')}
              >
                {selectedTab === 'you-offer' && (
                  <div className="absolute inset-0 bg-btn-grad rounded z-0" />
                )}
                <div className="relative z-10 text-[10px] font-medium leading-tight">
                  {yourOfferTabTitle}
                </div>
              </button>
              <button
                className={`flex-1 h-full min-h-7 p-1 rounded transition-colors duration-150 ease-in-out relative ${selectedTab === 'you-receive' ? 'text-white' : 'text-[#636F9B]'}`}
                onClick={() => setSelectedTab('you-receive')}
              >
                {selectedTab === 'you-receive' && (
                  <div className="absolute inset-0 bg-btn-grad rounded z-0" />
                )}
                <div className="relative z-10 text-[10px] font-medium leading-tight">
                  {youReceiveTabTitle}
                </div>
              </button>
            </div>

            <div className="flex-grow overflow-auto p-0">
              {selectedTab === 'you-offer' && (
                <>
                  {selectedSendItems.length > 0 ? (
                    <ItemGrid
                      isRight={false}
                      items={selectedSendItems}
                      onItemClick={removeItemFromSelectedSendItems}
                    />
                  ) : (
                    <EmptyState message="Add some items to your offer to start trading!" />
                  )}
                </>
              )}
              {selectedTab === 'you-receive' && (
                <>
                  {selectedReceiveItems.length > 0 ? (
                    <ItemGrid
                      isRight={true}
                      items={selectedReceiveItems}
                      onItemClick={removeItemFromSelectedReceiveItems}
                    />
                  ) : (
                    <EmptyState message="Choose the items you want to receive from us!" />
                  )}
                </>
              )}
            </div>
          </div>

          <div className="h-px bg-gray-800 my-1" />

          {hasItems && (
            <div
              className="w-full h-[60px] px-[15px] py-2.5 bg-grad-1 shadow-custom rounded-md mb-2 justify-between items-center flex cursor-pointer relative overflow-hidden"
              onClick={() => setShowDetailsModal(true)}
            >
              <div className="flex-col justify-start items-start inline-flex gap-0.5">
                <div className="flex items-center gap-2">
                  <div className="text-white text-[15px] leading-4 font-bold flex text-center gap-2">
                    <AnimatedNumber
                      className="flex gap-2"
                      prefix={<CoinIcon />}
                      value={displayValue.toNumber()}
                    />
                  </div>
                </div>
                <div className="justify-center items-center gap-1.5 inline-flex">
                  <p className="text-white text-xs leading-3 font-medium">{labelText}</p>
                  <PiHandTapDuotone className="text-blue-300" size={14} />
                </div>
              </div>
              <Image alt="logo-3d" height={40} src={Logo3D} width={40} />
            </div>
          )}

          {hasItems && (
            <Modal
              disableAnimation
              backdrop="opaque"
              classNames={{
                base: 'bg-dark/80 rounded-lg',
                body: 'p-4',
              }}
              isOpen={showDetailsModal}
              placement="center"
              size="xs"
              onOpenChange={() => setShowDetailsModal(false)}
            >
              <ModalContent className="py-3">
                <ModalBody>
                  <TooltipContent
                    amountNeeded={amountNeeded}
                    giveItemsValue={giveItemsValue}
                    netTradeValue={netTradeValue}
                    receiveItemsValue={receiveItemsValue}
                    siteBalance={siteBalance}
                    siteBalanceAfterTrade={siteBalanceAfterTrade}
                    onClose={() => setShowDetailsModal(false)}
                  />
                </ModalBody>
              </ModalContent>
            </Modal>
          )}

          <div className="w-full grid grid-cols-3 gap-1">
            <button
              className={`w-full py-3 bg-btn-grad saturate-0 flex justify-center items-center gap-2 text-white rounded-md ${hasActiveTrade ? 'opacity-50 cursor-not-allowed' : ''}`}
              disabled={isClearButtonDisabled}
              onClick={clearSelectedItems}
            >
              <FaTrash className="text-md" />
              Clear
            </button>
            <button
              className={`w-full py-3 bg-btn-grad flex justify-center items-center gap-2 text-white col-span-2 rounded-md ${
                isAuthenticated ? 'bg-btn-grad' : 'bg-gray-500'
              }`}
              onClick={() => {
                onClose();
                onStartTrade();
              }}
            >
              <TrendingUp className="text-sm" />
              Start Trade
            </button>
          </div>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
};

export default CartModal;
