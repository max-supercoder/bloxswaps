"use client";

import { cn, Separator } from "@heroui/react";
import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react";
import { getRarityColor } from "@web/src/components/trade/cards/utils/color";
import { useIsRTL } from "@web/src/hooks/util/useIsRTL";
import { Link } from "@web/src/i18n/navigation";
import { ItemRarity } from "@web/src/utils/constants";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState } from "react";

const TYPE_LINKS: Array<{ name: string; slug: string }> = [
  { name: "Gun", slug: "gun" },
  { name: "Knife", slug: "knife" },
  { name: "Pet", slug: "pet" },
];

const RARITY_LINKS: Array<{ name: string; slug: string; value: ItemRarity }> = [
  { name: "Unique", slug: "unique", value: ItemRarity.UNIQUE },
  { name: "Chroma", slug: "chroma", value: ItemRarity.CHROMA },
  { name: "Vintage", slug: "vintage", value: ItemRarity.VINTAGE },
  { name: "Ancient", slug: "ancient", value: ItemRarity.ANCIENT },
  { name: "Godly", slug: "godly", value: ItemRarity.GODLY },
  { name: "Legendary", slug: "legendary", value: ItemRarity.LEGENDARY },
  { name: "Rare", slug: "rare", value: ItemRarity.RARE },
  { name: "Uncommon", slug: "uncommon", value: ItemRarity.UNCOMMON },
  { name: "Common", slug: "common", value: ItemRarity.COMMON },
];

function TypeIcon({ type, active }: { type: string; active: boolean }) {
  const src = `/images/types/${type.toLowerCase()}.svg`;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-block h-3.5 w-3.5 shrink-0 transition-colors",
        active ? "bg-accent" : "bg-white/55 group-hover:bg-white/80",
      )}
      style={{
        maskImage: `url(${src})`,
        WebkitMaskImage: `url(${src})`,
        maskSize: "contain",
        WebkitMaskSize: "contain",
        maskRepeat: "no-repeat",
        WebkitMaskRepeat: "no-repeat",
        maskPosition: "center",
        WebkitMaskPosition: "center",
      }}
    />
  );
}

function RarityDot({ value }: { value: ItemRarity }) {
  const isChroma = value === ItemRarity.CHROMA;
  return (
    <span
      aria-hidden="true"
      className="inline-block h-2 w-2 shrink-0 rounded-full"
      style={
        isChroma
          ? {
              backgroundImage:
                "conic-gradient(from 0deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0, #D90000)",
            }
          : { backgroundColor: getRarityColor(value) }
      }
    />
  );
}

function Pill({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href as never}
      className={cn(
        "group inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium transition-colors",
        active
          ? "bg-accent/10 border border-accent/25 text-white shadow-[0_0_10px_rgba(234,56,77,0.08)]"
          : "bg-white/5 border border-white/8 text-white/70 hover:bg-white/[0.08] hover:border-white/15 hover:text-white",
      )}
      aria-current={active ? "page" : undefined}
    >
      {children}
    </Link>
  );
}

function ScrollArrow({
  side,
  visible,
  onClick,
  label,
}: {
  side: "start" | "end";
  visible: boolean;
  onClick: () => void;
  label: string;
}) {
  const isStart = side === "start";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
      className={cn(
        "absolute top-1/2 z-20 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-overlay/90 border border-white/10 text-white/70 backdrop-blur-sm transition-opacity duration-150 hover:text-white hover:border-white/20 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        isStart ? "-start-1" : "-end-1",
        visible ? "opacity-100" : "pointer-events-none opacity-0",
      )}
    >
      {isStart ? (
        <CaretLeftIcon size={14} weight="bold" className="rtl:rotate-180" />
      ) : (
        <CaretRightIcon size={14} weight="bold" className="rtl:rotate-180" />
      )}
    </button>
  );
}

type Props = {
  currentRarity?: string;
  currentType?: string;
};

export default function CategoryLinks({ currentRarity, currentType }: Props) {
  const tFilters = useTranslations("PAGES.VALUE_SHEET.FILTERS");
  const isRTL = useIsRTL();

  const isAllActive = !currentRarity && !currentType;
  const dividerClass = "h-3.5 w-px shrink-0 self-center bg-white/10";

  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollStart, setCanScrollStart] = useState(false);
  const [canScrollEnd, setCanScrollEnd] = useState(false);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      // In RTL, scrollLeft is negative in modern browsers; use absolute distance.
      const offset = Math.abs(el.scrollLeft);
      setCanScrollStart(offset > 1);
      setCanScrollEnd(offset < max - 1);
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, []);

  const handleScroll = (direction: "start" | "end") => {
    const el = scrollRef.current;
    if (!el) return;
    const sign = direction === "end" ? 1 : -1;
    const delta = (isRTL ? -sign : sign) * 220;
    el.scrollBy({ left: delta, behavior: "smooth" });
  };

  return (
    <div className="relative">
      <div
        ref={scrollRef}
        className="flex items-center gap-1.5 overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden"
        style={{
          maskImage: `linear-gradient(to right, transparent 0, black ${canScrollStart ? "32px" : "0"}, black calc(100% - ${canScrollEnd ? "32px" : "0px"}), transparent 100%)`,
          WebkitMaskImage: `linear-gradient(to right, transparent 0, black ${canScrollStart ? "32px" : "0"}, black calc(100% - ${canScrollEnd ? "32px" : "0px"}), transparent 100%)`,
        }}
      >
        <Pill href="/mm2-values" active={isAllActive}>
          {tFilters("BROWSE_ALL")}
        </Pill>
        <Separator orientation="vertical" className={dividerClass} />
        {TYPE_LINKS.map(({ name, slug }) => {
          const active = currentType?.toLowerCase() === slug;
          return (
            <Pill key={slug} href={`/mm2-values/${slug}`} active={active}>
              <TypeIcon type={slug} active={active} />
              {name}
            </Pill>
          );
        })}
        <Separator orientation="vertical" className={dividerClass} />
        {RARITY_LINKS.map(({ name, slug, value }) => {
          const active = currentRarity?.toLowerCase() === slug;
          return (
            <Pill key={slug} href={`/mm2-values/${slug}`} active={active}>
              <RarityDot value={value} />
              {name}
            </Pill>
          );
        })}
      </div>
      <ScrollArrow
        side="start"
        visible={canScrollStart}
        onClick={() => handleScroll("start")}
        label={tFilters("SCROLL_PREV")}
      />
      <ScrollArrow
        side="end"
        visible={canScrollEnd}
        onClick={() => handleScroll("end")}
        label={tFilters("SCROLL_NEXT")}
      />
    </div>
  );
}
