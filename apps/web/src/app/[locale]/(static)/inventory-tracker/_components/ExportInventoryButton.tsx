"use client";

import type { UserProfileResponseDto } from "@bloxswaps/dto";
import { Button, Spinner, toast } from "@heroui/react";
import { DownloadSimpleIcon } from "@phosphor-icons/react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

export default function ExportInventoryButton({
  robloxUsername,
  itemCount,
}: {
  robloxUsername: UserProfileResponseDto["robloxUsername"];
  itemCount: number;
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.EXPORT");
  const locale = useLocale();
  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const response = await fetch(`/api/inventory-card?locale=${locale}`);
      if (!response.ok) {
        throw new Error(`Inventory card responded ${response.status}`);
      }

      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `${robloxUsername}-mm2-inventory.png`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Failed to export inventory image", error);
      toast.danger(t("FAILED"));
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Button
      className="h-10 gap-2 rounded-full border border-border bg-surface px-4 text-sm font-medium text-white transition-colors hover:border-white/20"
      isDisabled={isExporting || itemCount === 0}
      variant="secondary"
      onPress={handleExport}
    >
      {isExporting ? (
        <Spinner size="sm" />
      ) : (
        <DownloadSimpleIcon size={16} weight="bold" />
      )}
      {isExporting ? t("EXPORTING") : t("BUTTON")}
    </Button>
  );
}
