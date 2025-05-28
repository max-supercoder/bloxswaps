import { Accordion, AccordionItem, Button, cn, ScrollShadow } from '@heroui/react';
import LeftTradeMascot from '@web/public/images/offer-trade-bg.png';
import RightTradeMascot from '@web/public/images/receive-trade-bg.png';
import ItemCard from '@web/src/components/trade/cards/ItemCard';
import SearchCard from '@web/src/components/trade/cards/SearchCard';
import Coin from '@web/src/components/ui/icons/svgs/coin.svg';
import { useSendInventorySync } from '@web/src/hooks/useSendInventorySync';
import { useInventoryStore } from '@web/src/stores/inventory';
import { SelectableItem, useProductsStore } from '@web/src/stores/products';
import { useTradeStore } from '@web/src/stores/trade';
import Decimal from 'decimal.js';
import { animate, AnimatePresence, motion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { FaTrash } from 'react-icons/fa';
import { IoMdCart } from 'react-icons/io';

const itemVariants = {
  hidden: { opacity: 0, scale: 0.8, y: 20 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      type: 'spring',
      stiffness: 300,
      damping: 24,
    },
  },
  exit: {
    opacity: 0,
    scale: 0.8,
    y: -20,
    transition: {
      duration: 0.2,
    },
  },
};

const emptyStateVariants = {
  hidden: {
    opacity: 0,
    scale: 0.95,
    transition: { duration: 0.2 },
  },
  visible: {
    opacity: 1,
    scale: 1,
    transition: {
      duration: 0.3,
      staggerChildren: 0.1,
    },
  },
  exit: {
    opacity: 0,
    scale: 0.95,
    transition: { duration: 0.2 },
  },
};

const emptyStateChildVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      type: 'spring',
      stiffness: 300,
      damping: 30,
    },
  },
  exit: { opacity: 0, y: -20 },
};

const useCartItems = (isRight: boolean) => {
  return useProductsStore((state) =>
    isRight ? state.selectedReceiveItems : state.selectedSendItems
  );
};

const useClearCart = (isRight: boolean) => {
  return useProductsStore((state) =>
    isRight ? state.clearSelectedReceiveItems : state.clearSelectedSendItems
  );
};

type CartItem = SelectableItem;

const useCartCalculations = (items: CartItem[], isRight: boolean) => {
  const totalValue = useMemo(() => {
    return items.length > 0
      ? items.reduce(
          (acc: number, item: CartItem) =>
            isRight
              ? acc +
                (new Decimal(item.currentPrices.sellPrice || 0).toNumber() || 0) *
                  item.selectedQuantity
              : acc +
                (new Decimal(item.currentPrices.buyPrice || 0).toNumber() || 0) *
                  item.selectedQuantity,
          0
        )
      : 0;
  }, [items, isRight]);

  const totalQuantity = useMemo(() => {
    return items.length > 0
      ? items.reduce((acc: number, item: CartItem) => acc + item.selectedQuantity, 0)
      : 0;
  }, [items]);

  return { totalValue, totalQuantity };
};

const Counter = React.memo(function Counter({
  value,
  isRight,
}: {
  value: number;
  isRight?: boolean;
}) {
  const nodeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = nodeRef.current;
    if (!node) return;

    const animation = animate(Number(node.textContent || 0), value, {
      duration: 0.3,
      onUpdate: (latest) => {
        node.textContent = latest.toFixed(2);
      },
    });

    return () => animation.stop();
  }, [value]);

  return (
    <div
      ref={nodeRef}
      className={cn('max-w-[70px] min-w-10', isRight ? 'text-right' : 'text-left')}
    >
      0.00
    </div>
  );
});

const CartItemCardWrapper = React.memo(
  ({ item, isRight, disabled }: { item: CartItem; isRight?: boolean; disabled?: boolean }) => {
    return (
      <motion.div
        key={`${item.displayName}-${item.rarity}`}
        layout
        animate="visible"
        className="h-full w-full"
        exit="exit"
        initial="hidden"
        variants={itemVariants}
      >
        <ItemCard
          disabled={disabled}
          isInOffer={true}
          isRight={isRight}
          item={item}
          quantity={item.selectedQuantity}
        />
      </motion.div>
    );
  }
);
CartItemCardWrapper.displayName = 'CartItemCardWrapper';

const EmptyState = React.memo(function EmptyState({
  title,
  subtitle,
  body,
  isRight,
}: {
  title: string;
  subtitle: string;
  body: string;
  isRight?: boolean;
}) {
  return (
    <motion.div
      animate="visible"
      className={cn(
        'flex h-full z-10 relative w-full justify-center flex-col overflow-hidden px-7 select-none',
        isRight ? 'items-end' : 'items-start'
      )}
      exit="exit"
      initial="hidden"
      variants={emptyStateVariants}
    >
      <motion.div
        className="text-white text-lg font-bold text-center "
        variants={emptyStateChildVariants}
      >
        {title}
      </motion.div>
      <motion.div
        className="text-slate-500 text-xs font-medium "
        variants={emptyStateChildVariants}
      >
        {subtitle}
      </motion.div>
      <motion.div
        className="text-slate-500/60 text-xs font-normal "
        variants={emptyStateChildVariants}
      >
        {body}
      </motion.div>

      <motion.div
        animate={{ opacity: 1 }}
        className={cn(
          'bg-custom-radial absolute bottom-0 h-full w-[274px] opacity-100',
          isRight ? 'left-0 transform-gpu rotate-180' : 'right-0'
        )}
        exit={{ opacity: 0 }}
        initial={{ opacity: 0 }}
        transition={{ duration: 0.3 }}
      />

      <motion.div
        animate={{
          x: 0,
          opacity: 0.3,
          scale: 1,
          transition: {
            type: 'spring',
            stiffness: 200,
            damping: 20,
            delay: 0.2,
          },
        }}
        className="absolute bottom-[-85px] z-10"
        exit={{
          x: isRight ? -50 : 50,
          opacity: 0,
          scale: 0.8,
          transition: { duration: 0.2 },
        }}
        initial={{
          x: isRight ? 50 : -50,
          opacity: 0,
          scale: 0.8,
        }}
        style={{
          right: !isRight ? '-16px' : 'auto',
          left: isRight ? '-16px' : 'auto',
        }}
      >
        <Image
          alt="trade-mascot"
          className="h-[261px] w-[268px] mix-blend-color-dodge object-cover rounded-xl"
          height={261}
          loading="eager"
          src={isRight ? RightTradeMascot : LeftTradeMascot}
          width={268}
        />
      </motion.div>

      <motion.div
        animate={{ scaleX: 1 }}
        className={cn(
          'w-full h-[3px] bg-bright-red absolute bottom-0 left-0',
          !isRight ? 'rotate-0 rounded-b-md' : 'rotate-180 rounded-t-md'
        )}
        exit={{ scaleX: 0 }}
        initial={{ scaleX: 0 }}
        transition={{ duration: 0.3 }}
      />
    </motion.div>
  );
});

const CartItemsGrid = React.memo(
  ({ items, isRight, disabled }: { items: CartItem[]; isRight?: boolean; disabled?: boolean }) => {
    return (
      <div
        className={cn(
          'h-full w-full grid grid-cols-[repeat(auto-fill,minmax(6rem,_1fr))] [grid-auto-rows:8rem] items-center gap-1 justify-center p-2',
          disabled && 'opacity-50 cursor-not-allowed pointer-events-none'
        )}
      >
        <AnimatePresence mode="popLayout">
          {items.map((item) => (
            <CartItemCardWrapper
              key={`${item.id}-${item.rarity}-cart`}
              disabled={disabled}
              isRight={isRight}
              item={item}
            />
          ))}
        </AnimatePresence>
      </div>
    );
  }
);
CartItemsGrid.displayName = 'CartItemsGrid';

const CartHeader = React.memo(
  ({
    totalValue,
    totalQuantity,
    isRight,
  }: {
    totalValue: number;
    totalQuantity: number;
    isRight?: boolean;
  }) => {
    return (
      <div
        className={cn(
          'flex items-center justify-center gap-[10px]',
          isRight ? 'flex-row-reverse' : 'flex-row'
        )}
      >
        {totalQuantity > 0 && (
          <div className="h-5 w-5 flex items-center justify-center rounded-full bg-accent">
            <p className="text-center text-white text-xs font-bold flex items-center gap-1">
              {totalQuantity}
            </p>
          </div>
        )}

        <div
          className={cn(
            'gap-[5px] flex items-center justify-center',
            isRight ? 'flex-row' : 'flex-row-reverse'
          )}
        >
          <IoMdCart className={cn(isRight ? 'scale-x-[-1]' : '')} size={18} />
          <div
            className={cn(
              'text-right text-white text-sm font-semibold inline-flex items-center justify-center gap-1',
              isRight ? 'flex-row-reverse' : 'flex-row'
            )}
          >
            <Image alt="coin" className="w-4 h-4" src={Coin} />
            <motion.div
              className={cn(
                'text-white text-sm font-semibold',
                isRight ? 'text-right' : 'text-left'
              )}
            >
              <Counter isRight={isRight} value={totalValue} />
            </motion.div>
          </div>
        </div>
      </div>
    );
  }
);
CartHeader.displayName = 'CartHeader';

export default function OfferTradeCard({
  title,
  subtitle,
  isRight = false,
  body,
}: {
  title: string;
  subtitle: string;
  body: string;
  isRight?: boolean;
}) {
  const { sendTradeActiveTab, setSendTradeActiveTab } = useInventoryStore();
  const t = useTranslations();
  const { activeTrade } = useTradeStore();
  const { siteInventory, userInventory } = useInventoryStore();

  // Check if there's an active trade
  const hasActiveTrade = !!activeTrade;

  // Call the custom hook to handle send inventory sync
  // Pass the necessary props (ensure these are available in scope)
  useSendInventorySync({ activeTab: sendTradeActiveTab, siteInventory, userInventory });

  const items = useCartItems(!!isRight);
  const clearCart = useClearCart(!!isRight);

  const { totalValue, totalQuantity } = useCartCalculations(items, isRight);

  const handleTabChange = useCallback((index: number) => {
    setSendTradeActiveTab(index);
  }, []);

  const handleClearCart = useCallback(() => {
    if (hasActiveTrade) return; // Don't allow clearing cart during an active trade
    clearCart();
  }, [clearCart, hasActiveTrade]);

  const isEmpty = items.length === 0;

  const headerContent = useMemo(
    () => <CartHeader isRight={isRight} totalQuantity={totalQuantity} totalValue={totalValue} />,
    [totalValue, totalQuantity, isRight]
  );

  return (
    <div className="w-full overflow-hidden">
      <div className="bg-black w-full pt-2 px-4 min-[912px]:px-0">
        <Accordion
          isCompact
          className="px-0"
          defaultExpandedKeys={[`${title}-${isRight}`]}
          style={{ paddingLeft: 0, paddingRight: 0 }}
        >
          <AccordionItem
            key={`${title}-${isRight}`}
            aria-label={title}
            classNames={{
              base: 'bg-dark rounded-b-md rounded-t-md min-[912px]:rounded-bl-0 min-[912px]:rounded-b-none min-[912px]:rounded-t-md px-0 relative',
              title: 'px-0',
              trigger: cn(
                'px-2 py-0 h-[50px] !shadow-lg !shadow-black/70',
                isRight ? 'flex-row' : 'flex-row-reverse'
              ),
              content: 'p-0',
            }}
            title={
              <div
                className={cn(
                  'w-full flex justify-between items-center',
                  isRight ? 'flex-row-reverse' : 'flex-row'
                )}
              >
                <div
                  className={cn(
                    'text-white text-sm font-semibold ',
                    isRight ? 'flex-row-reverse' : 'flex-row'
                  )}
                >
                  {title}
                </div>
                {headerContent}
              </div>
            }
          >
            <ScrollShadow hideScrollBar className="h-[168px]" offset={10} size={20}>
              <AnimatePresence mode="wait">
                {isEmpty ? (
                  <EmptyState body={body} isRight={isRight} subtitle={subtitle} title={title} />
                ) : (
                  <CartItemsGrid disabled={hasActiveTrade} isRight={isRight} items={items} />
                )}
              </AnimatePresence>
            </ScrollShadow>
            {items.length > 0 ? (
              <Button
                className={`absolute bottom-0 right-0 w-fit h-7 bg-btn-grad rounded-tl-md rounded-tr-none rounded-bl-none rounded-br-md justify-center items-center flex border-[#fa4257] border-1 shadow-lg hover:shadow-[#D31027] transition-all saturate-0 ${hasActiveTrade ? 'opacity-50 cursor-not-allowed' : ''}`}
                isDisabled={hasActiveTrade}
                onPress={handleClearCart}
              >
                <FaTrash className="text-sm" />
                {t('PAGES.TRADE.COMMON.CLEAR_CART')}
              </Button>
            ) : null}
          </AccordionItem>
        </Accordion>
      </div>

      {React.createElement(SearchCard, {
        activeTab: sendTradeActiveTab,
        isRight,
        tabs: [t('PAGES.TRADE.COMMON.MY_SKINS'), t('PAGES.TRADE.COMMON.ALL_SKINS')],
        onTabChange: handleTabChange,
      })}
    </div>
  );
}
