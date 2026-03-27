"use client";
import type { ItemDetailsResponseDto } from "@bloxswaps/dto";
import { Button, ScrollShadow } from "@heroui/react";
import type { InventoryItem } from "@web/src/@types/api.responses";
import GridItemCard from "@web/src/components/trade/cards/GridItemCard";
import { MOST_TRADED_ITEM_DATA } from "@web/src/constants/most-traded-items";
import { useIsMobile } from "@web/src/hooks/util/useDeviceType";
import { useIsRTL } from "@web/src/hooks/util/useIsRTL";
import { Link } from "@web/src/i18n/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { MdChevronLeft, MdChevronRight } from "react-icons/md";
import RadialGlow from "./common/RadialGlow";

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
  const lastPointerX = useRef(0);
  const lastPointerTime = useRef(0);
  const pointerVelocity = useRef(0);
  const activePointerId = useRef<number | null>(null);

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

  const updateScrollPosition = (clientX: number) => {
    if (!scrollRef.current) return;

    const element = scrollRef.current;
    const dragDelta = dragStartX.current - clientX;
    const maxScroll = element.scrollWidth - element.clientWidth;

    if (isRTL) {
      const newScrollLeft = scrollStartLeft.current - dragDelta;
      element.scrollLeft = Math.min(0, Math.max(newScrollLeft, -maxScroll));
    } else {
      const newScrollLeft = scrollStartLeft.current + dragDelta;
      element.scrollLeft = Math.max(0, Math.min(newScrollLeft, maxScroll));
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!scrollRef.current) return;

    e.preventDefault();
    activePointerId.current = e.pointerId;
    setIsDragging(true);
    dragStartX.current = e.clientX;
    scrollStartLeft.current = scrollRef.current.scrollLeft;
    lastPointerX.current = e.clientX;
    lastPointerTime.current = performance.now();
    pointerVelocity.current = 0;
    scrollRef.current.style.scrollBehavior = "auto";
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    if (!scrollRef.current) return;

    e.preventDefault();
    const now = performance.now();
    const elapsed = now - lastPointerTime.current;
    if (elapsed > 0) {
      pointerVelocity.current = (e.clientX - lastPointerX.current) / elapsed;
    }
    lastPointerX.current = e.clientX;
    lastPointerTime.current = now;
    updateScrollPosition(e.clientX);
  };

  const endPointerDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;

    activePointerId.current = null;
    setIsDragging(false);
    dragEndTimestamp.current = Date.now();

    if (!scrollRef.current) return;

    scrollRef.current.style.scrollBehavior = "smooth";
    const momentumScroll = pointerVelocity.current * 300;
    scrollRef.current.scrollBy({
      left: isRTL ? momentumScroll : -momentumScroll,
      behavior: "smooth",
    });

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleCardClick = (e: React.MouseEvent) => {
    // Suppress navigation if the click immediately followed a drag gesture
    if (Date.now() - dragEndTimestamp.current < 200) {
      e.preventDefault();
    }
  };

  const itemData = items && items.length > 0 ? items : MOST_TRADED_ITEM_DATA;

  const mapMostTradedItems = () => {
    return itemData.map((item) => (
      <Link
        key={item.id}
        href={{ pathname: "/trade-mm2", query: { search: item.displayName } }}
        className="w-28 h-32 shrink-0"
        onClickCapture={handleCardClick}
        prefetch={false}
      >
        <GridItemCard
          isRight
          quantity={0}
          onClick={() => {}}
          item={item as unknown as InventoryItem}
        />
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
        className="max-w-full max-h-36 mt-6 lg:scrollbar-hide overflow-x-auto"
        orientation="horizontal"
      >
        {isMobile ? (
          <div className="flex items-center gap-1 py-2 w-fit">
            {mapMostTradedItems()}
          </div>
        ) : (
          <div
            className={`flex items-center gap-1 py-2 select-none w-fit overflow-visible ${
              isDragging ? "cursor-grabbing" : "cursor-grab"
            }`}
            style={{ touchAction: "pan-y" }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endPointerDrag}
            onPointerCancel={endPointerDrag}
            onPointerLeave={endPointerDrag}
          >
            {mapMostTradedItems()}
          </div>
        )}
      </ScrollShadow>
      <RadialGlow className="bottom-4 -right-4 w-20 h-20" />
    </section>
  );
}
