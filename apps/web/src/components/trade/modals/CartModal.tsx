import { Button, Modal, ModalBody, ModalContent, ModalHeader, Tab, Tabs } from '@heroui/react';
import Logo3D from '@web/public/images/tradeArrows.png';
import ItemCard from '@web/src/components/trade/cards/ItemCard';
import AnimatedNumber from '@web/src/components/ui/common/AnimatedNumber';
import CoinIcon from '@web/src/components/ui/icons/CoinIcon';
import { useTradeCalculations } from '@web/src/hooks/useTradeCalculations';
import { useAuthStore } from '@web/src/stores/auth';
import { SelectableItem, useProductsStore } from '@web/src/stores/products';
import { useTradeStore } from '@web/src/stores/trade';
import Decimal from 'decimal.js';
import { AnimatePresence, motion } from 'framer-motion';
import { TrendingUp } from 'lucide-react';
import Image from 'next/image';
import React, { Key, memo, useCallback, useMemo, useState } from 'react';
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
      <motion.div
        animate={{ scale: 1, opacity: 1 }}
        initial={{ scale: 0.8, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 25 }}
      >
        <FaBoxOpen className="text-6xl text-gray-400" />
      </motion.div>
      <motion.p
        animate={{ y: 0, opacity: 1 }}
        className="text-white text-xl font-semibold leading-tight"
        initial={{ y: 20, opacity: 0 }}
        transition={{ delay: 0.1 }}
      >
        No Items Selected
      </motion.p>
      <motion.p
        animate={{ y: 0, opacity: 1 }}
        className="text-gray-400 text-sm font-medium leading-tight text-center max-w-xs"
        initial={{ y: 20, opacity: 0 }}
        transition={{ delay: 0.2 }}
      >
        {message}
      </motion.p>
    </div>
  );
});

const itemVariants = {
  hidden: { scale: 0.8, opacity: 0 },
  visible: (i: number) => ({
    scale: 1,
    opacity: 1,
    transition: {
      delay: i * 0.05,
      type: 'spring',
      stiffness: 300,
      damping: 25,
    },
  }),
  exit: { scale: 0.8, opacity: 0, transition: { duration: 0.2 } },
};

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
      <AnimatePresence>
        {items.map((item, i) => (
          <motion.div
            key={item.id}
            layout
            animate="visible"
            className="h-full"
            custom={i}
            exit="exit"
            initial="hidden"
            variants={itemVariants}
          >
            <ItemCard
              isInOffer={true}
              isRight={isRight}
              item={item}
              quantity={item.selectedQuantity}
              onClick={() => onItemClick(item)}
            />
          </motion.div>
        ))}
      </AnimatePresence>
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

  const [selectedTab, setSelectedTab] = React.useState<string | null>(null);

  const yourOfferTab = useMemo(
    () => (
      <TabValue
        color="bg-blue-600 text-white"
        count={selectedSendItems.length}
        title="Your Offer"
        value={giveItemsValue}
      />
    ),
    [giveItemsValue, selectedSendItems.length]
  );

  const youReceiveTab = useMemo(
    () => (
      <TabValue
        color="bg-purple-600 text-white"
        count={selectedReceiveItems.length}
        title="You Receive"
        value={receiveItemsValue}
      />
    ),
    [receiveItemsValue, selectedReceiveItems.length]
  );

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
      base: 'w-full h-auto !p-0 bg-dark rounded-md',
      tabList: 'w-full min-h-7 bg-inputColor gap-0 rounded-md',
      panel: 'p-0 flex-1',
      tab: 'w-full h-full min-h-7 p-1',
      cursor: 'bg-btn-grad rounded !text-white',
      tabContent:
        'text-center group-data-[selected=true]:text-white text-[#636F9B] text-[10px] font-medium leading-tight',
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

  const [showDetailsModal, setShowDetailsModal] = useState(false);

  return (
    <Modal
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
          <motion.div
            animate={{ opacity: 1 }}
            className="flex justify-between items-center"
            initial={{ opacity: 0 }}
          >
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
          </motion.div>
        </ModalHeader>
        <ModalBody className="h-full w-full flex flex-col">
          <div className="flex-grow overflow-auto">
            <Tabs
              aria-label="Cart"
              classNames={tabsClassNames}
              size="lg"
              onSelectionChange={handleSelectionChange}
            >
              <Tab key="you-offer" title={yourOfferTab}>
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
              <Tab key="you-receive" title={youReceiveTab}>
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
          </div>

          <div className="h-px bg-gray-800 my-1" />

          {hasItems && (
            <>
              <motion.div
                animate={{ opacity: 1, y: 0 }}
                className="w-full h-[60px] px-[15px] py-2.5 bg-grad-1 shadow-custom rounded-md mb-2 justify-between items-center flex cursor-pointer relative overflow-hidden hover:shadow-lg transition-shadow duration-300"
                initial={{ opacity: 0, y: 10 }}
                transition={{ type: 'spring', stiffness: 300, damping: 25 }}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                onClick={() => setShowDetailsModal(true)}
              >
                {/* Animated pulse effect */}
                <motion.div
                  animate={{
                    scale: [1, 1.03, 1],
                    opacity: [0, 0.2, 0],
                  }}
                  className="absolute inset-0 bg-blue-500/10 rounded-md"
                  transition={{
                    duration: 2,
                    repeat: Infinity,
                    repeatType: 'loop',
                  }}
                />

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
                    <motion.div
                      animate={{
                        scale: [1, 1.2, 1],
                        rotate: [0, 0, 0],
                      }}
                      className="text-blue-400"
                      transition={{
                        duration: 1.5,
                        repeat: Infinity,
                        repeatType: 'loop',
                      }}
                    >
                      <PiHandTapDuotone className="animate-pulse text-blue-300" size={14} />
                    </motion.div>
                  </div>
                </div>
                <Image alt="logo-3d" height={40} src={Logo3D} width={40} />
              </motion.div>

              <Modal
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
            </>
          )}

          <motion.div
            animate={{ opacity: 1, y: 0 }}
            className="w-full grid grid-cols-3 gap-1"
            initial={{ opacity: 0, y: 20 }}
            transition={{ delay: 0.2 }}
          >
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
          </motion.div>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
};

export default CartModal;
