"use client";

import type { InventoryItemDetailsResponseDto } from "@bloxswaps/dto";
import { Button } from "@heroui/react";
import { DownloadSimpleIcon } from "@phosphor-icons/react";
import logo from "@web/public/images/logo.png";
import ReadOnlyItemCard from "@web/src/app/[locale]/users/[username]/_components/ReadOnlyItemCard";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { Decimal } from "decimal.js";
import { toPng } from "html-to-image";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

// Cap the items rendered into the exported image to keep dimensions sane
const MAX_EXPORT_ITEMS = 60;

interface ExportInventoryButtonProps {
  displayName: string;
  username: string;
  avatarUrl?: string;
  totalInventoryValue: number;
  totalCompletedTrades: number;
  totalValueTraded: number;
  inventory: InventoryItemDetailsResponseDto[];
}

function formatValue(value: number) {
  return value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function ExportInventoryButton({
  displayName,
  username,
  avatarUrl,
  totalInventoryValue,
  totalCompletedTrades,
  totalValueTraded,
  inventory,
}: ExportInventoryButtonProps) {
  const t = useTranslations("INVENTORY_TRACKER.EXPORT");
  const cardRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);

  const topItems = [...inventory]
    .sort((a, b) =>
      new Decimal(b.currentPrices?.sellPrice ?? 0).comparedTo(
        new Decimal(a.currentPrices?.sellPrice ?? 0),
      ),
    )
    .slice(0, MAX_EXPORT_ITEMS);
  const hiddenCount = inventory.length - topItems.length;

  const handleExport = async () => {
    if (!cardRef.current) return;
    setIsExporting(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: "#06080D",
        skipFonts: true,
        imagePlaceholder:
          "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      });
      const link = document.createElement("a");
      link.download = `bloxswaps-inventory-${username}.png`;
      link.href = dataUrl;
      link.click();
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <>
      <Button
        className="h-9 gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs text-foreground/80 transition-colors hover:bg-white/[0.06]"
        isDisabled={isExporting}
        size="sm"
        variant="ghost"
        onPress={handleExport}
      >
        <DownloadSimpleIcon size={14} weight="bold" />
        {isExporting ? t("EXPORTING") : t("BUTTON")}
      </Button>

      {/* Off-screen export card */}
      <div className="pointer-events-none fixed -left-[9999px] top-0">
        <div
          ref={cardRef}
          className="w-[880px] bg-[#06080D] p-8"
          style={{ background: "#06080D" }}
        >
          <div className="mb-6 flex items-center justify-between">
            <div className="flex items-center gap-4">
              {avatarUrl ? (
                <Image
                  alt={displayName}
                  className="h-16 w-16 rounded-xl border-2 border-white/10"
                  height={64}
                  loading="eager"
                  src={avatarUrl}
                  unoptimized
                  width={64}
                />
              ) : null}
              <div>
                <h2 className="text-2xl font-bold text-white">{displayName}</h2>
                <p className="text-sm text-white/40">@{username}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[11px] uppercase tracking-wider text-white/40">
                {t("INVENTORY_VALUE")}
              </p>
              <div className="flex items-center justify-end gap-1.5">
                <CoinIcon className="h-6 w-6 text-accent" />
                <span className="text-3xl font-bold text-white">
                  {formatValue(totalInventoryValue)}
                </span>
              </div>
            </div>
          </div>

          <div className="mb-6 grid grid-cols-2 gap-4">
            <div className="rounded-xl border border-white/6 bg-white/[0.03] p-4">
              <p className="text-[11px] uppercase tracking-wider text-white/40">
                {t("COMPLETED_TRADES")}
              </p>
              <p className="mt-1 text-xl font-bold text-white">
                {totalCompletedTrades}
              </p>
            </div>
            <div className="rounded-xl border border-white/6 bg-white/[0.03] p-4">
              <p className="text-[11px] uppercase tracking-wider text-white/40">
                {t("VALUE_TRADED")}
              </p>
              <div className="mt-1 flex items-center gap-1.5">
                <CoinIcon className="h-4 w-4 text-accent" />
                <span className="text-xl font-bold text-white">
                  {formatValue(totalValueTraded)}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-8 gap-1">
            {topItems.map((item) => (
              <div className="aspect-square overflow-hidden" key={item.id}>
                <ReadOnlyItemCard item={item} />
              </div>
            ))}
          </div>
          {hiddenCount > 0 ? (
            <p className="mt-3 text-center text-xs text-white/40">
              {t("MORE_ITEMS", { count: String(hiddenCount) })}
            </p>
          ) : null}

          <div className="mt-6 flex items-center justify-center gap-2 border-t border-white/6 pt-5">
            <Image
              alt="BloxSwaps"
              className="h-6 w-auto"
              loading="eager"
              src={logo}
              unoptimized
            />
            <span className="text-sm font-semibold tracking-wide text-white/70">
              bloxswaps.com
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
