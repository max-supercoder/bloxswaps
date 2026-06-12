"use client";
import { TradeRole } from "@bloxswaps/database";
import type { ItemDetailsResponseDto } from "@bloxswaps/dto";
import { Button, ScrollShadow } from "@heroui/react";
import GridItemCard, {
  type TradeCardItem,
} from "@web/src/components/trade/cards/GridItemCard";
import { MOST_TRADED_ITEM_DATA } from "@web/src/constants/most-traded-items";
import { useIsMobile } from "@web/src/hooks/util/useDeviceType";
import { useIsRTL } from "@web/src/hooks/util/useIsRTL";
import { Link } from "@web/src/i18n/navigation";
import { motion, type PanInfo } from "motion/react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { MdChevronLeft, MdChevronRight } from "react-icons/md";
import RadialGlow from "./common/RadialGlow";

function toTradeCardItem(item: ItemDetailsResponseDto): TradeCardItem {
  return {
    id: item.id,
    displayName: item.displayName,
    type: item.type,
    rarity: item.rarity,
    chroma: item.chroma,
    image: item.image ?? null,
    price: item.currentPrices?.sellPrice?.toString() || "0",
    badgeQuantity: 0,
    maxQuantity: 0,
    state: "available",
  };
}

export default function MostTradedSection({
  items,
}: {
  items?: ItemDetailsResponseDto[];
}) {
  const t = useTranslations("PAGES.HOME_PAGE.MOST_TRADED_SECTION");
  const isRTL = useIsRTL();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAtStart, setIsAtStart] = useState(true);
  const [isAtEnd, setIsAtEnd] = useState(false);
  const isMobile = useIsMobile();
  const dragStartX = useRef(0);
  const scrollStartLeft = useRef(0);
  const dragEndTimestamp = useRef(0);

  const checkScrollPosition = useCallback(() => {
    if (!scrollRef.current) return;

    const element = scrollRef.current;
    const maxScroll = element.scrollWidth - element.clientWidth;
    // In RTL, Chrome uses negative scrollLeft (0 at start, -maxScroll at end)
    const normalizedScroll = isRTL ? -element.scrollLeft : element.scrollLeft;

    setIsAtStart(normalizedScroll <= 0);
    setIsAtEnd(normalizedScroll >= maxScroll - 1);
  }, [isRTL]);

  // Listen for scroll events and window resize
  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;

    checkScrollPosition();

    element.addEventListener("scroll", checkScrollPosition);
    window.addEventListener("resize", checkScrollPosition);

    return () => {
      element.removeEventListener("scroll", checkScrollPosition);
      window.removeEventListener("resize", checkScrollPosition);
    };
  }, [checkScrollPosition]);

  const scroll = (direction: "left" | "right") => {
    if (scrollRef.current) {
      const scrollAmount = 220;
      const actualDirection = isRTL
        ? direction === "left"
          ? "right"
          : "left"
        : direction;
      scrollRef.current.scrollBy({
        left: actualDirection === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  };

  const handleDragStart = (
    e: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => {
    e.preventDefault();
    setIsDragging(true);
    if (scrollRef.current) {
      scrollRef.current.style.scrollBehavior = "auto";
      dragStartX.current = info.point.x;
      scrollStartLeft.current = scrollRef.current.scrollLeft;
    }
  };

  const handleDrag = (
    e: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => {
    e.preventDefault();
    if (scrollRef.current) {
      const element = scrollRef.current;
      const dragDelta = dragStartX.current - info.point.x;
      const maxScroll = element.scrollWidth - element.clientWidth;
      if (isRTL) {
        const newScrollLeft = scrollStartLeft.current - dragDelta;
        element.scrollLeft = Math.min(0, Math.max(newScrollLeft, -maxScroll));
      } else {
        const newScrollLeft = scrollStartLeft.current + dragDelta;
        element.scrollLeft = Math.max(0, Math.min(newScrollLeft, maxScroll));
      }
    }
  };

  const handleDragEnd = (
    e: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => {
    e.preventDefault();
    setIsDragging(false);
    dragEndTimestamp.current = Date.now();

    if (!scrollRef.current) return;

    scrollRef.current.style.scrollBehavior = "smooth";

    // Add momentum based on velocity
    const velocity = info.velocity.x;
    const momentumScroll = velocity * 0.3;

    scrollRef.current.scrollBy({
      left: isRTL ? momentumScroll : -momentumScroll,
      behavior: "smooth",
    });
  };

  const handleCardClick = (e: React.MouseEvent) => {
    // Suppress navigation if the click immediately followed a drag gesture
    if (Date.now() - dragEndTimestamp.current < 200) {
      e.preventDefault();
    }
  };

  // Fall back to static data when the API items predate slug support
  const itemData =
    items?.length && items.every((item) => item.slug)
      ? items
      : MOST_TRADED_ITEM_DATA;

  const mapMostTradedItems = () => {
    return itemData.map((item) => (
      <Link
        key={item.id}
        href={{ pathname: "/mm2-values/[slug]", params: { slug: item.slug } }}
        className="w-28 h-32 shrink-0"
        onClickCapture={handleCardClick}
        prefetch={false}
      >
        <GridItemCard item={toTradeCardItem(item)} tradeRole={TradeRole.APP} />
      </Link>
    ));
  };

  return (
    <section className="h-fit w-full px-9 sm:px-16 sm:py-16 xl:px-56 2xl:px-72 relative">
      {/* Header and controls */}
      <div className="h-fit flex items-start justify-between">
        <div className="text-2xl font-semibold max-w-3/4">
          {t.rich("HEADING", {
            accent: (chunks) => <span className="text-accent">{chunks}</span>,
          })}
        </div>
        <div className="h-10 flex gap-3">
          <Button
            onPress={() => scroll("left")}
            className="h-full w-10 bg-[#23283A] rounded-md flex items-center justify-center cursor-pointer hover:bg-[#2a3044] transition-colors"
            isIconOnly
            isDisabled={isAtStart}
          >
            <MdChevronLeft className="rtl:rotate-180" size={24} />
          </Button>
          <Button
            onPress={() => scroll("right")}
            className="h-full w-10 bg-[#23283A] rounded-md flex items-center justify-center cursor-pointer hover:bg-[#2a3044] transition-colors"
            isIconOnly
            isDisabled={isAtEnd}
          >
            <MdChevronRight className="rtl:rotate-180" size={24} />
          </Button>
        </div>
      </div>

      <div className="absolute h-120 w-120 -left-1/2 top-0 z-10 md:left-0 md:top-0 dotted-pattern-circular-grid-bg opacity-5 before:opacity-50 pointer-events-none"></div>
      <RadialGlow className="left-0" />
      {/* Items carousel */}
      <ScrollShadow
        ref={scrollRef}
        size={10}
        className="max-w-full max-h-36 mt-6 overflow-x-auto overflow-y-clip [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        orientation="horizontal"
      >
        {isMobile ? (
          <div className="flex items-center gap-1 py-2 w-fit">
            {mapMostTradedItems()}
          </div>
        ) : (
          <motion.div
            drag="x"
            dragDirectionLock
            dragElastic={0}
            dragMomentum={true}
            dragConstraints={{ left: 0, right: 0 }}
            dragTransition={{ power: 1 }}
            onDragStart={handleDragStart}
            onDrag={handleDrag}
            onDragEnd={handleDragEnd}
            className={`flex items-center gap-1 py-2 select-none w-fit overflow-visible ${
              isDragging ? "cursor-grabbing" : "cursor-grab"
            }`}
          >
            {mapMostTradedItems()}
          </motion.div>
        )}
      </ScrollShadow>
      <RadialGlow className="bottom-4 -right-4 w-20 h-20" />
    </section>
  );
}
