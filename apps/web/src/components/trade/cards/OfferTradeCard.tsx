import { Accordion, Button, cn, ScrollShadow } from "@heroui/react";
import LeftTradeMascot from "@web/public/images/offer-trade-bg.png";
import RightTradeMascot from "@web/public/images/receive-trade-bg.png";
import CartItemCard from "@web/src/components/trade/cards/CartItemCard";
import SearchCard from "@web/src/components/trade/cards/SearchCard";
import { useSendInventorySync } from "@web/src/hooks/inventory/useSendInventorySync";
import { type SelectableItem, useCartStore } from "@web/src/stores/cart";
import { useInventoryStore } from "@web/src/stores/inventory";
import { useTradeStore } from "@web/src/stores/trade";
import Decimal from "decimal.js";
import { AnimatePresence, animate, motion } from "motion/react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { FaTrash } from "react-icons/fa";
import { IoMdCart } from "react-icons/io";

const itemVariants = {
  hidden: { opacity: 0, scale: 0.8, y: 20 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { type: "spring", stiffness: 300, damping: 24 },
  },
  exit: {
    opacity: 0,
    scale: 0.8,
    y: -20,
    transition: { duration: 0.2 },
  },
} as const;

const useCartItems = (isRight: boolean) => {
  return useCartStore((state) =>
    isRight ? state.selectedReceiveItems : state.selectedSendItems,
  );
};

const useClearCart = (isRight: boolean) => {
  return useCartStore((state) =>
    isRight ? state.clearSelectedReceiveItems : state.clearSelectedSendItems,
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
                (new Decimal(item.currentPrices.sellPrice || 0).toNumber() ||
                  0) *
                  item.selectedQuantity
              : acc +
                (new Decimal(item.currentPrices.buyPrice || 0).toNumber() ||
                  0) *
                  item.selectedQuantity,
          0,
        )
      : 0;
  }, [items, isRight]);

  const totalQuantity = useMemo(() => {
    return items.length > 0
      ? items.reduce(
          (acc: number, item: CartItem) => acc + item.selectedQuantity,
          0,
        )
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
      className={cn(
        "max-w-[70px] min-w-10",
        isRight ? "text-right" : "text-left",
      )}
    >
      0.00
    </div>
  );
});

const CartItemCardWrapper = React.memo(
  ({
    item,
    isRight,
    disabled,
  }: {
    item: CartItem;
    isRight?: boolean;
    disabled?: boolean;
  }) => (
    <motion.div
      key={`${item.displayName}-${item.rarity}`}
      layout
      animate="visible"
      className="h-full w-full"
      exit="exit"
      initial="hidden"
      variants={itemVariants}
    >
      <CartItemCard disabled={disabled} isRight={isRight} item={item} />
    </motion.div>
  ),
);
CartItemCardWrapper.displayName = "CartItemCardWrapper";

const EmptyState = React.memo(function EmptyState({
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
      animate={{ opacity: 1 }}
      className={cn(
        "flex h-full w-full items-center justify-center relative select-none overflow-hidden",
      )}
      exit={{ opacity: 0 }}
      initial={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div
        className={cn(
          "flex flex-col gap-0.5 z-10",
          isRight ? "items-end text-right pr-6" : "items-start text-left pl-6",
        )}
      >
        <p className="text-white/25 text-xs">{subtitle}</p>
        <p className="text-white/15 text-[10px]">{body}</p>
      </div>
      <motion.div
        animate={
          {
            x: 0,
            opacity: 0.3,
            scale: 1,
            transition: {
              type: "spring",
              stiffness: 200,
              damping: 20,
              delay: 0.2,
            },
          } as const
        }
        className="absolute bottom-[-85px] z-0"
        exit={{
          x: isRight ? -50 : 50,
          opacity: 0,
          scale: 0.8,
          transition: { duration: 0.2 },
        }}
        initial={{ x: isRight ? 50 : -50, opacity: 0, scale: 0.8 }}
        style={{
          right: !isRight ? "-16px" : "auto",
          left: isRight ? "-16px" : "auto",
        }}
      >
        <Image
          priority
          unoptimized
          alt="trade-mascot"
          className="h-[261px] w-[268px] mix-blend-color-dodge object-cover rounded-xl"
          height={261}
          src={isRight ? RightTradeMascot : LeftTradeMascot}
          width={268}
        />
      </motion.div>
    </motion.div>
  );
});

const CartItemsGrid = React.memo(
  ({
    items,
    isRight,
    disabled,
  }: {
    items: CartItem[];
    isRight?: boolean;
    disabled?: boolean;
  }) => (
    <div
      className={cn(
        "h-full w-full grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] auto-rows-[8rem] items-center gap-1 justify-center p-2",
        disabled && "opacity-50 cursor-not-allowed pointer-events-none",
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
  ),
);
CartItemsGrid.displayName = "CartItemsGrid";

const CartHeader = React.memo(
  ({
    totalValue,
    totalQuantity,
    isRight,
  }: {
    totalValue: number;
    totalQuantity: number;
    isRight?: boolean;
  }) => (
    <div
      dir="ltr"
      className={cn(
        "flex items-center gap-2",
        isRight ? "flex-row-reverse" : "flex-row",
      )}
    >
      {totalQuantity > 0 && (
        <div className="h-5 w-5 flex items-center justify-center rounded-full bg-accent text-white text-[10px] font-bold leading-none tabular-nums">
          {totalQuantity}
        </div>
      )}
      <div
        className={cn(
          "flex items-center gap-1",
          isRight ? "flex-row" : "flex-row-reverse",
        )}
      >
        <IoMdCart
          className={cn("text-white/40", isRight && "scale-x-[-1]")}
          size={15}
        />
        <div
          className={cn(
            "text-white/80 text-xs font-semibold inline-flex items-center gap-1",
            isRight ? "flex-row-reverse" : "flex-row",
          )}
        >
          <Image
            alt="coin"
            className="w-3.5 h-3.5"
            height={14}
            src="/images/coin.png"
            width={14}
          />
          <Counter isRight={isRight} value={totalValue} />
        </div>
      </div>
    </div>
  ),
);
CartHeader.displayName = "CartHeader";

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
  const sendTradeActiveTab = useInventoryStore((s) => s.sendTradeActiveTab);
  const setSendTradeActiveTab = useInventoryStore(
    (s) => s.setSendTradeActiveTab,
  );
  const t = useTranslations();
  const activeTrade = useTradeStore((s) => s.activeTrade);
  const siteInventory = useInventoryStore((s) => s.siteInventory);
  const userInventory = useInventoryStore((s) => s.userInventory);

  const hasActiveTrade = !!activeTrade;

  useSendInventorySync({
    activeTab: sendTradeActiveTab,
    siteInventory,
    userInventory,
  });

  const items = useCartItems(!!isRight);
  const clearCart = useClearCart(!!isRight);

  const { totalValue, totalQuantity } = useCartCalculations(items, isRight);

  const handleTabChange = useCallback(
    (index: number) => {
      setSendTradeActiveTab(index);
    },
    [setSendTradeActiveTab],
  );

  const handleClearCart = useCallback(() => {
    if (hasActiveTrade) return;
    clearCart();
  }, [clearCart, hasActiveTrade]);

  const isEmpty = items.length === 0;

  const headerContent = useMemo(
    () => (
      <CartHeader
        isRight={isRight}
        totalQuantity={totalQuantity}
        totalValue={totalValue}
      />
    ),
    [totalValue, totalQuantity, isRight],
  );

  return (
    <div className="w-full overflow-hidden">
      <div className="w-full pt-2 px-4 min-[912px]:px-0">
        <Accordion
          className="rounded-lg border border-white/6 bg-overlay min-[912px]:rounded-b-none"
          defaultExpandedKeys={[`${title}-${isRight}`]}
          hideSeparator
          style={{ paddingLeft: 0, paddingRight: 0 }}
        >
          <Accordion.Item
            id={`${title}-${isRight}`}
            className="relative overflow-hidden"
          >
            <Accordion.Heading>
              <Accordion.Trigger
                aria-label={title}
                className={cn(
                  "flex h-10 items-center border-b border-accent/10 px-3",
                  isRight ? "flex-row" : "flex-row-reverse",
                )}
              >
                <div
                  className={cn(
                    "flex w-full items-center justify-between",
                    isRight ? "flex-row-reverse" : "flex-row",
                  )}
                >
                  <span className="text-white/80 text-sm font-semibold tracking-wide">
                    {title}
                  </span>
                  {headerContent}
                </div>
                <Accordion.Indicator className="hidden" />
              </Accordion.Trigger>
            </Accordion.Heading>
            <Accordion.Panel>
              <Accordion.Body className="p-0">
                <div className="relative overflow-hidden">
                  {/* Subtle dot grid pattern — fades outward so mascots stay clear */}
                  <div
                    className="absolute inset-0 pointer-events-none z-0"
                    style={{
                      backgroundImage:
                        "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0)",
                      backgroundSize: "20px 20px",
                      maskImage:
                        "radial-gradient(ellipse 50% 60% at 50% 50%, black 0%, transparent 100%)",
                      WebkitMaskImage:
                        "radial-gradient(ellipse 50% 60% at 50% 50%, black 0%, transparent 100%)",
                    }}
                  />
                  {/* Side accent glow */}
                  <div
                    className={cn(
                      "absolute top-0 bottom-0 w-px z-0",
                      isRight ? "right-0" : "left-0",
                      "bg-linear-to-b from-transparent via-accent/20 to-transparent",
                    )}
                  />
                  <ScrollShadow
                    hideScrollBar
                    className="h-[168px] relative z-1"
                    offset={10}
                    size={20}
                  >
                    <AnimatePresence mode="wait">
                      {isEmpty ? (
                        <EmptyState
                          body={body}
                          isRight={isRight}
                          subtitle={subtitle}
                          title={title}
                        />
                      ) : (
                        <CartItemsGrid
                          disabled={hasActiveTrade}
                          isRight={isRight}
                          items={items}
                        />
                      )}
                    </AnimatePresence>
                  </ScrollShadow>
                  <AnimatePresence>
                    {items.length > 0 && (
                      <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 4 }}
                        transition={{ duration: 0.15 }}
                        className="absolute bottom-1.5 right-1.5 z-10"
                      >
                        <Button
                          isIconOnly
                          size="sm"
                          className={cn(
                            "min-w-7 h-7 w-7 rounded-lg cursor-pointer",
                            "bg-white/5 text-white/30 hover:text-accent hover:bg-accent/10 border border-white/6 hover:border-accent/20",
                            "transition-colors",
                            hasActiveTrade && "opacity-40 cursor-not-allowed",
                          )}
                          aria-label={t("PAGES.TRADE.COMMON.CLEAR_CART")}
                          isDisabled={hasActiveTrade}
                          onPress={handleClearCart}
                        >
                          <FaTrash size={10} />
                        </Button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </Accordion.Body>
            </Accordion.Panel>
          </Accordion.Item>
        </Accordion>
      </div>

      {React.createElement(SearchCard, {
        activeTab: sendTradeActiveTab,
        isRight,
        tabs: [
          t("PAGES.TRADE.COMMON.MY_SKINS"),
          t("PAGES.TRADE.COMMON.ALL_SKINS"),
        ],
        onTabChange: handleTabChange,
      })}
    </div>
  );
}
