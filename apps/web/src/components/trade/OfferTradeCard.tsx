import { Accordion, AccordionItem, Button, cn, ScrollShadow } from '@heroui/react';
import LeftTradeMascot from '@web/public/images/offer-trade-bg.png';
import RightTradeMascot from '@web/public/images/receive-trade-bg.png';
import ShoppingBag from '@web/src/components/icons/ShoppingBag';
import Coin from '@web/src/components/icons/svgs/coin.svg';
import ItemCard from '@web/src/components/item/ItemCard';
import SearchCard from '@web/src/components/trade/SearchCard';
import ToggleBar from '@web/src/components/trade/ToggleBar';
import { useProductsStore } from '@web/src/stores/products';
import clsx from 'clsx';
import { animate, AnimatePresence, motion } from 'framer-motion';
import Image from 'next/image';
import { forwardRef, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FaTrash } from 'react-icons/fa';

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

const Counter = memo(function Counter({ value, isRight }: { value: number; isRight?: boolean }) {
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
      className={cn('max-w-[60px] min-w-10', isRight ? 'text-right' : 'text-left')}
    >
      0.00
    </div>
  );
});

const ItemCardWrapper = memo(
  forwardRef(function ItemCardWrapper(
    { item, isRight }: { item: any; isRight?: boolean },
    ref: React.Ref<HTMLDivElement>
  ) {
    return (
      <motion.div
        key={`${item.title}-${item.rarity}`}
        ref={ref}
        layout
        animate="visible"
        className="h-full w-full"
        exit="exit"
        initial="hidden"
        variants={itemVariants}
      >
        <ItemCard isInOffer={true} isRight={isRight} item={item} />
      </motion.div>
    );
  })
);

const EmptyState = memo(function EmptyState({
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
      className={clsx(
        'min-[912px]:flex hidden h-full z-10 relative w-full justify-center flex-col overflow-hidden px-7',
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
        className={clsx(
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
          src={isRight ? RightTradeMascot : LeftTradeMascot}
          width={268}
        />
      </motion.div>

      <motion.div
        animate={{ scaleX: 1 }}
        className={clsx(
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

export default memo(function OfferTradeCard({
  title,
  subtitle,
  isRight,
  body,
}: {
  title: string;
  subtitle: string;
  body: string;
  isRight?: boolean;
}) {
  const {
    selectedSendItems,
    selectedReceiveItems,
    clearSelectedReceiveItems,
    clearSelectedSendItems,
  } = useProductsStore();
  const [activeTab, setActiveTab] = useState(0);

  const handleTabChange = useCallback((index: number) => {
    setActiveTab(index);
  }, []);

  const totalValue = useMemo(() => {
    const items = isRight ? selectedReceiveItems : selectedSendItems;
    return items.reduce((acc, item) => acc + item.price * item.quantity, 0);
  }, [isRight, selectedReceiveItems, selectedSendItems]);

  const totalQuantity = useMemo(() => {
    const items = isRight ? selectedReceiveItems : selectedSendItems;
    return items.reduce((acc, item) => acc + item.quantity, 0);
  }, [isRight, selectedReceiveItems, selectedSendItems]);

  const headerContent = useMemo(
    () => (
      <div
        className={clsx(
          'flex items-center justify-center gap-[10px]',
          isRight ? 'flex-row-reverse' : 'flex-row'
        )}
      >
        {isRight
          ? selectedReceiveItems.length > 0 && (
              <div className="h-5 w-5 flex items-center justify-center rounded-full bg-accent">
                <p className="text-center text-white text-xs font-bold  flex items-center gap-1">
                  {totalQuantity}
                </p>
              </div>
            )
          : selectedSendItems.length > 0 && (
              <div className="h-5 w-5 flex items-center justify-center rounded-full bg-accent">
                <p className="text-center text-white text-xs font-bold  flex items-center gap-1">
                  {totalQuantity}
                </p>
              </div>
            )}

        <div
          className={clsx(
            'gap-[5px] flex items-center justify-center',
            isRight ? 'flex-row' : 'flex-row-reverse'
          )}
        >
          <ShoppingBag />
          <div
            className={cn(
              'text-right text-white text-sm font-semibold  inline-flex items-center justify-center gap-1',
              isRight ? 'flex-row-reverse' : 'flex-row'
            )}
          >
            <Image alt="coin" className="w-4 h-4" src={Coin} />
            <motion.div
              className={cn(
                'text-white text-sm font-semibold ',
                isRight ? 'text-right' : 'text-left'
              )}
            >
              <Counter isRight={isRight} value={totalValue} />
            </motion.div>
          </div>
        </div>
      </div>
    ),
    [isRight, selectedReceiveItems.length, selectedSendItems.length, totalValue]
  );

  const items = isRight ? selectedReceiveItems : selectedSendItems;
  const isEmpty = items.length === 0;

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
              trigger: clsx(
                'px-2 py-0 h-[50px] !shadow-lg !shadow-black/70',
                isRight ? 'flex-row' : 'flex-row-reverse'
              ),
              content: 'p-0',
            }}
            title={
              <div
                className={clsx(
                  'w-full flex justify-between items-center',
                  isRight ? 'flex-row-reverse' : 'flex-row'
                )}
              >
                <div
                  className={clsx(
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
                  <div className="h-full w-full grid grid-cols-[repeat(auto-fill,minmax(6rem,_1fr))] [grid-auto-rows:8rem] items-center gap-1 justify-center p-2">
                    <AnimatePresence mode="popLayout">
                      {items.map((item) => (
                        <ItemCardWrapper
                          key={`${item.title}-${item.rarity}`}
                          isRight={isRight}
                          item={item}
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                )}
              </AnimatePresence>
            </ScrollShadow>
            {items.length > 0 ? (
              <Button
                className="absolute bottom-0 right-0 w-fit h-7 bg-btn-grad rounded-tl-md rounded-tr-none rounded-bl-none rounded-br-md justify-center items-center flex border-[#fa4257] border-1 shadow-lg hover:shadow-[#D31027] transition-all saturate-0"
                onPress={() => {
                  if (isRight) {
                    clearSelectedReceiveItems();
                  } else {
                    clearSelectedSendItems();
                  }
                }}
              >
                <FaTrash className="text-sm" />
                Clear Cart
              </Button>
            ) : null}
          </AccordionItem>
        </Accordion>
      </div>

      <SearchCard
        activeTab={activeTab}
        isRight={isRight}
        tabs={['Your skins', 'All skins']}
        onTabChange={handleTabChange}
      />
      {!isRight && (
        <div className="px-4 w-full block min-[1216px]:hidden bg-dark pb-2 h-fit">
          <ToggleBar
            activeTab={activeTab}
            tabs={['My skins', 'All skins']}
            onTabChange={handleTabChange}
          />
        </div>
      )}
    </div>
  );
});
