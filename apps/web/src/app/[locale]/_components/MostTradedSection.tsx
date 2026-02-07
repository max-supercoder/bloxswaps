"use client";
import { Button, ScrollShadow } from "@heroui/react";
import type { InventoryItem } from "@web/src/@types/api.responses";
import GridItemCard from "@web/src/components/trade/cards/GridItemCard";
import { useIsMobile } from "@web/src/hooks/util/useDeviceType";
import { Link } from "@web/src/i18n/navigation";
import { motion, type PanInfo } from "framer-motion";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { MdChevronLeft, MdChevronRight } from "react-icons/md";
import RadialGlow from "./common/RadialGlow";

const MOST_TRADED_ITEM_DATA = [
  {
    id: "cmj8e3mkv00rcfozo4dgeegf9",
    availableQuantity: 0,
    totalQuantity: 0,
    image:
      "https://tr.rbxcdn.com/180DAY-afed12ca0d0d8dace6ea46a85c360c20/250/250/Model/Png/noFilter",
    displayName: "Corrupt",
    chroma: false,
    rarity: "UNIQUE",
    type: "Knife",
    stockLimit: 189,
    currentPrices: {
      sellPrice: "853.88",
      marketPrice: "825",
      buyPrice: "796.13",
      demand: 5,
    },
  },
  {
    id: "cmj8e3m8v00chfozoa4s2k6h4",
    availableQuantity: 0,
    totalQuantity: 0,
    image:
      "https://tr.rbxcdn.com/180DAY-c41fa77993571245b90e67b9593685a6/250/250/Model/Png/noFilter",
    displayName: "Harvester",
    chroma: false,
    rarity: "ANCIENT",
    type: "Gun",
    stockLimit: 189,
    currentPrices: {
      sellPrice: "465.75",
      marketPrice: "450",
      buyPrice: "434.25",
      demand: 4,
    },
  },
  {
    id: "cmj8e3mhh00mmfozopzx684k6",
    availableQuantity: 0,
    totalQuantity: 0,
    image:
      "https://tr.rbxcdn.com/180DAY-3a4d534d9c77ab9f646354a5c100dff9/250/250/Model/Png/noFilter",
    displayName: "Icepiercer",
    chroma: false,
    rarity: "ANCIENT",
    type: "Gun",
    stockLimit: 189,
    currentPrices: {
      sellPrice: "336.38",
      marketPrice: "325",
      buyPrice: "313.63",
      demand: 4,
    },
  },
  {
    id: "cmj8e3m5x008sfozoa5fyqai6",
    availableQuantity: 0,
    totalQuantity: 0,
    image:
      "https://tr.rbxcdn.com/180DAY-c8cf4759a9b26708fc728acb7f534940/250/250/Image/Png/noFilter",
    displayName: "Traveler's Gun",
    chroma: true,
    rarity: "GODLY",
    type: "Gun",
    stockLimit: 189,
    currentPrices: {
      sellPrice: "134550",
      marketPrice: "130000",
      buyPrice: "125450",
      demand: 8,
    },
  },
  {
    id: "cmj8e3mcu00hbfozoduvjziyy",
    availableQuantity: 0,
    totalQuantity: 0,
    image:
      "https://tr.rbxcdn.com/180DAY-1f579f6a04d8bf6aedcade5513710bf5/250/250/Model/Png/noFilter",
    displayName: "Gingerscope",
    chroma: false,
    rarity: "ANCIENT",
    type: "Gun",
    stockLimit: 189,
    currentPrices: {
      sellPrice: "19147.5",
      marketPrice: "18500",
      buyPrice: "17852.5",
      demand: 7,
    },
  },
  {
    id: "cmj8e3m1l0036fozoo7erntiz",
    availableQuantity: 0,
    totalQuantity: 0,
    image:
      "https://tr.rbxcdn.com/180DAY-68e0a4ad7c9ffd1f9ce24bf57b5d982b/250/250/Model/Png/noFilter",
    displayName: "Traveler's Axe",
    chroma: false,
    rarity: "ANCIENT",
    type: "Knife",
    stockLimit: 189,
    currentPrices: {
      sellPrice: "9056.25",
      marketPrice: "8750",
      buyPrice: "8443.75",
      demand: 7,
    },
  },
  {
    id: "cmj8e3mh600m5fozotnvpnlua",
    availableQuantity: 0,
    totalQuantity: 0,
    image:
      "https://tr.rbxcdn.com/180DAY-1570ef29e19d65eb664ca1012eb71ff1/250/250/Image/Png/noFilter",
    displayName: "Raygun",
    chroma: true,
    rarity: "GODLY",
    type: "Gun",
    stockLimit: 189,
    currentPrices: {
      sellPrice: "8538.75",
      marketPrice: "8250",
      buyPrice: "7961.25",
      demand: 6,
    },
  },
  {
    id: "cmj8e3m680099fozobcxgftcm",
    availableQuantity: 0,
    totalQuantity: 0,
    image:
      "https://tr.rbxcdn.com/180DAY-e8543203b6e6b91e998e566c81756a87/250/250/Image/Png/noFilter",
    displayName: "Sunrise",
    chroma: true,
    rarity: "GODLY",
    type: "Gun",
    stockLimit: 189,
    currentPrices: {
      sellPrice: "7555.5",
      marketPrice: "7300",
      buyPrice: "7044.5",
      demand: 6,
    },
  },
  {
    id: "cmj8e3mg900l2fozodfi2s2r4",
    availableQuantity: 0,
    totalQuantity: 0,
    image:
      "https://tr.rbxcdn.com/180DAY-f676cdc1bb9587bc53f4e590282db3ff/250/250/Image/Png/noFilter",
    displayName: "Turkey",
    chroma: false,
    rarity: "GODLY",
    type: "Knife",
    stockLimit: 189,
    currentPrices: {
      sellPrice: "1759.5",
      marketPrice: "1700",
      buyPrice: "1640.5",
      demand: 6,
    },
  },
  {
    id: "cmj8e3mb700f9fozokd2yxxwh",
    availableQuantity: 0,
    totalQuantity: 0,
    image:
      "https://tr.rbxcdn.com/180DAY-739f9f30f9fa44ea05d1222d5cb1a8ee/250/250/Decal/Png/noFilter",
    displayName: "Snow Dagger",
    chroma: true,
    rarity: "GODLY",
    type: "Knife",
    stockLimit: 189,
    currentPrices: {
      sellPrice: "4450.5",
      marketPrice: "4300",
      buyPrice: "4149.5",
      demand: 6,
    },
  },
  {
    id: "cmj8e3mfz00ksfozo975v0q6h",
    availableQuantity: 0,
    totalQuantity: 0,
    image:
      "https://tr.rbxcdn.com/180DAY-2f351b083b62865c499291e60e929cd1/250/250/Image/Png/noFilter",
    displayName: "Sunset",
    chroma: true,
    rarity: "GODLY",
    type: "Knife",
    stockLimit: 189,
    currentPrices: {
      sellPrice: "4243.5",
      marketPrice: "4100",
      buyPrice: "3956.5",
      demand: 6,
    },
  },
  {
    id: "cmj8e3mlr00sjfozozj6eocbp",
    availableQuantity: 0,
    totalQuantity: 0,
    image:
      "https://tr.rbxcdn.com/180DAY-50bb023f54e8dbae44aa4b02d61ce050/250/250/Image/Png/noFilter",
    displayName: "Evergun",
    chroma: false,
    rarity: "GODLY",
    type: "Gun",
    stockLimit: 189,
    currentPrices: {
      sellPrice: "3829.5",
      marketPrice: "3700",
      buyPrice: "3570.5",
      demand: 6,
    },
  },
  {
    id: "cmj8e3m9t00defozo748jfnkt",
    availableQuantity: 0,
    totalQuantity: 0,
    image:
      "https://tr.rbxcdn.com/180DAY-0e7d5b63792528083835037b41ddc9ca/250/250/Model/Png/noFilter",
    displayName: "Constellation",
    chroma: false,
    rarity: "GODLY",
    type: "Gun",
    stockLimit: 189,
    currentPrices: {
      sellPrice: "3622.5",
      marketPrice: "3500",
      buyPrice: "3377.5",
      demand: 6,
    },
  },
  {
    id: "cmj8e3md600hmfozow7alwttv",
    availableQuantity: 0,
    totalQuantity: 0,
    image:
      "https://tr.rbxcdn.com/180DAY-abb1dae8788d59b3e0798998c89c2837/250/250/Image/Png/noFilter",
    displayName: "Evergreen",
    chroma: false,
    rarity: "GODLY",
    type: "Knife",
    stockLimit: 189,
    currentPrices: {
      sellPrice: "2898",
      marketPrice: "2800",
      buyPrice: "2702",
      demand: 6,
    },
  },
  {
    id: "cmj8e3m9600cnfozoqkg7jdfc",
    availableQuantity: 0,
    totalQuantity: 0,
    image:
      "https://tr.rbxcdn.com/180DAY-a2972d51d69adb3a54c016bbd7a1144a/250/250/Image/Png/noFilter",
    displayName: "Watergun",
    chroma: true,
    rarity: "GODLY",
    type: "Gun",
    stockLimit: 189,
    currentPrices: {
      sellPrice: "2846.25",
      marketPrice: "2750",
      buyPrice: "2653.75",
      demand: 5,
    },
  },
  {
    id: "cmj8e3miq00ojfozo4f6t8gg6",
    availableQuantity: 0,
    totalQuantity: 0,
    image:
      "https://tr.rbxcdn.com/180DAY-0318376693903817da4f87955c69399e/250/250/Model/Png/noFilter",
    displayName: "Celestial",
    chroma: false,
    rarity: "ANCIENT",
    type: "Knife",
    stockLimit: 189,
    currentPrices: {
      sellPrice: "1966.5",
      marketPrice: "1900",
      buyPrice: "1833.5",
      demand: 6,
    },
  },
  {
    id: "cmj8e3m1a002ofozof89p6cce",
    availableQuantity: 0,
    totalQuantity: 0,
    image:
      "https://tr.rbxcdn.com/180DAY-9cbea2c8ebc04ee130b4a0b7836f08be/250/250/Model/Png/noFilter",
    displayName: "Vampire's Gun",
    chroma: false,
    rarity: "GODLY",
    type: "Gun",
    stockLimit: 189,
    currentPrices: {
      sellPrice: "1863",
      marketPrice: "1800",
      buyPrice: "1737",
      demand: 5,
    },
  },
  {
    id: "cmj8e3m7900a4fozoga9xnnrf",
    availableQuantity: 16,
    totalQuantity: 16,
    image:
      "https://tr.rbxcdn.com/180DAY-572a09b9bef9e75ca6a85667d449659b/250/250/Model/Png/noFilter",
    displayName: "Turtle",
    chroma: false,
    rarity: "UNCOMMON",
    type: "Knife",
    stockLimit: 10,
    currentPrices: {
      sellPrice: "1811.25",
      marketPrice: "1",
      buyPrice: "15",
      demand: null,
    },
  },
  {
    id: "cmj8e3miq00oafozo98hlt71j",
    availableQuantity: 0,
    totalQuantity: 0,
    image:
      "https://tr.rbxcdn.com/180DAY-6f2e3fb56ab3a8b299dcd7f305fe49c9/250/250/Model/Png/noFilter",
    displayName: "Bauble",
    chroma: false,
    rarity: "GODLY",
    type: "Gun",
    stockLimit: 189,
    currentPrices: {
      sellPrice: "1112.63",
      marketPrice: "1075",
      buyPrice: "1037.38",
      demand: 6,
    },
  },
  {
    id: "cmj8e3m0y0028fozo2ovxc3c0",
    availableQuantity: 0,
    totalQuantity: 0,
    image:
      "https://tr.rbxcdn.com/180DAY-f8b3e376fcd3f626f62fcfdbe7865245/250/250/Model/Png/noFilter",
    displayName: "Darkshot",
    chroma: false,
    rarity: "GODLY",
    type: "Gun",
    stockLimit: 189,
    currentPrices: {
      sellPrice: "1014.3",
      marketPrice: "980",
      buyPrice: "945.7",
      demand: 6,
    },
  },
  {
    id: "cmj8e3mfa00jqfozoz8kxiw40",
    availableQuantity: 0,
    totalQuantity: 0,
    image:
      "https://tr.rbxcdn.com/180DAY-cd815fa5340b58d5400f041c310f6d81/250/250/Model/Png/noFilter",
    displayName: "Darksword",
    chroma: false,
    rarity: "GODLY",
    type: "Knife",
    stockLimit: 189,
    currentPrices: {
      sellPrice: "993.6",
      marketPrice: "960",
      buyPrice: "926.4",
      demand: 6,
    },
  },
  {
    id: "cmj8e3mj200oxfozoc5ogxoj6",
    availableQuantity: 0,
    totalQuantity: 0,
    image:
      "https://tr.rbxcdn.com/180DAY-3955f7b96488b7e58204b8aeded819fb/250/250/Model/Png/noFilter",
    displayName: "Blossom",
    chroma: false,
    rarity: "GODLY",
    type: "Gun",
    stockLimit: 189,
    currentPrices: {
      sellPrice: "936.68",
      marketPrice: "905",
      buyPrice: "873.33",
      demand: 5,
    },
  },
  {
    id: "cmj8e3m0n001qfozo1if7qa6o",
    availableQuantity: 0,
    totalQuantity: 0,
    image:
      "https://tr.rbxcdn.com/180DAY-633d304afb04769f4f377f5dae886565/250/250/Model/Png/noFilter",
    displayName: "Sakura",
    chroma: false,
    rarity: "GODLY",
    type: "Knife",
    stockLimit: 189,
    currentPrices: {
      sellPrice: "926.33",
      marketPrice: "895",
      buyPrice: "863.68",
      demand: 5,
    },
  },
  {
    id: "cmj8e3m4z007ifozokstgpyy9",
    availableQuantity: 0,
    totalQuantity: 0,
    image:
      "https://tr.rbxcdn.com/180DAY-28356b66a70790177164a73b49bf6f86/250/250/Model/Png/noFilter",
    displayName: "Vampire's Axe",
    chroma: false,
    rarity: "ANCIENT",
    type: "Knife",
    stockLimit: 189,
    currentPrices: {
      sellPrice: "802.13",
      marketPrice: "775",
      buyPrice: "747.88",
      demand: 5,
    },
  },
  {
    id: "cmj8e3ma600e3fozohg6v7sna",
    availableQuantity: 0,
    totalQuantity: 0,
    image:
      "https://tr.rbxcdn.com/180DAY-743702f9a3183d83ac5ce6c1a17a4078/250/250/Image/Png/noFilter",
    displayName: "Alienbeam",
    chroma: true,
    rarity: "GODLY",
    type: "Knife",
    stockLimit: 189,
    currentPrices: {
      sellPrice: "14231.25",
      marketPrice: "13750",
      buyPrice: "13268.75",
      demand: 6,
    },
  },
];

export default function MostTradedSection() {
  const t = useTranslations("PAGES.HOME_PAGE.MOST_TRADED_SECTION");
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
    const currentScroll = element.scrollLeft;

    setIsAtStart(currentScroll <= 0);
    setIsAtEnd(currentScroll >= maxScroll - 1); // -1 for floating point tolerance
  }, []);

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
      scrollRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  };

  const handleDragStart = (e: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    e.preventDefault();
    setIsDragging(true);
    if (scrollRef.current) {
      scrollRef.current.style.scrollBehavior = "auto";
      dragStartX.current = info.point.x;
      scrollStartLeft.current = scrollRef.current.scrollLeft;
    }
  };

  const handleDrag = (e: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    e.preventDefault();
    if (scrollRef.current) {
      const element = scrollRef.current;
      const dragDelta = dragStartX.current - info.point.x;
      console.log(dragDelta);
      const newScrollLeft = scrollStartLeft.current + dragDelta;
      const maxScroll = element.scrollWidth - element.clientWidth;

      element.scrollLeft = Math.max(0, Math.min(newScrollLeft, maxScroll));
    }
  };

  const handleDragEnd = (e: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    e.preventDefault();
    setIsDragging(false);
    dragEndTimestamp.current = Date.now();

    if (!scrollRef.current) return;

    scrollRef.current.style.scrollBehavior = "smooth";

    // Add momentum based on velocity
    const velocity = info.velocity.x;
    const momentumScroll = velocity * 0.3;

    scrollRef.current.scrollBy({
      left: -momentumScroll,
      behavior: "smooth",
    });
  };

  const handleCardClick = (e: React.MouseEvent) => {
    // Suppress navigation if the click immediately followed a drag gesture
    if (Date.now() - dragEndTimestamp.current < 200) {
      e.preventDefault();
    }
  };

  const mapMostTradedItems = () => {
    return MOST_TRADED_ITEM_DATA.map((item) => (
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
            <MdChevronLeft size={24} />
          </Button>
          <Button
            onPress={() => scroll("right")}
            className="h-full w-10 bg-[#23283A] rounded-md flex items-center justify-center cursor-pointer hover:bg-[#2a3044] transition-colors"
            isIconOnly
            isDisabled={isAtEnd}
          >
            <MdChevronRight size={24} />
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
          <div className="flex items-center gap-1 py-2 w-fit">{mapMostTradedItems()}</div>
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
