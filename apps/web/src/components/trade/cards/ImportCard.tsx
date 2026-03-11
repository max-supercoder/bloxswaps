// eslint-disable-next-line unused-imports/no-unused-imports
import type { BotResponseDto } from "@bloxswaps/dto/dist/dtos/bot/bot-response.dto";
import { addToast } from "@heroui/react";
import { cn } from "@heroui/theme";
import RightTradeMascot from "@web/public/images/receive-trade-bg.png";
import InventoryRequestModal from "@web/src/components/trade/modals/InventoryRequestModal";
import RobloxImport from "@web/src/components/ui/icons/svgs/import.svg";
import { useMakeInventoryRequest } from "@web/src/hooks/inventory/useInventory";
import { useInventoryStore } from "@web/src/stores/inventory";
import { isAxiosError } from "axios";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

interface IMobileImportCard {
  onClick?: () => void;
}

/**
 * Mobile Import Card
 * @description This is a mobile-optimized version of the ImportCard for use in mobile layouts
 * @param onClick - Callback function to handle click event
 * @returns MobileImportCard component
 */
export default function MobileImportCard({ onClick }: IMobileImportCard) {
  const t = useTranslations();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { inventoryRequest, setInventoryRequest } = useInventoryStore();
  const [botInfo, setBotInfo] = useState<BotResponseDto | null>(null);

  useEffect(() => {
    // This effect ensures that if the inventory request is cleared from the global state
    // (e.g., upon completion or cancellation), the modal will close automatically.
    if (!inventoryRequest && isModalOpen) {
      setIsModalOpen(false);
    }
  }, [inventoryRequest, isModalOpen]);

  const { mutate: makeInventoryRequest, isPending } = useMakeInventoryRequest(
    (data) => {
      // On success, show the modal
      setIsModalOpen(true);
      setBotInfo(data.bot);
      setInventoryRequest(data);
      if (onClick) {
        onClick();
      }
    },
    (error) => {
      addToast({
        title: "Failed to make inventory request",
        description: isAxiosError(error)
          ? error.response?.data.message
          : error.message,
        color: "danger",
      });
    },
  );

  const handleClick = () => {
    // Make the inventory request first
    makeInventoryRequest();
  };

  const handleCloseModal = (isRefresh?: boolean) => {
    setIsModalOpen(false);
    if (isRefresh) {
      window.location.reload();
    }
  };

  return (
    <>
      <button
        className={cn(
          "h-full w-full flex flex-col relative overflow-hidden",
          isPending && "opacity-70 cursor-wait",
        )}
        style={{
          background:
            "linear-gradient(to right top, rgba(215,3,8,0.9), transparent, black)",
          borderBottom: "2px solid #D70308",
        }}
        type="button"
        tabIndex={0}
        onClick={handleClick}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            handleClick();
          }
        }}
      >
        {/* Content container */}
        <div className="relative h-full w-full flex flex-col justify-center items-center p-1.5">
          {/* Background image */}
          <Image
            alt="background"
            className="absolute inset-0 h-full w-full object-cover opacity-15"
            src={RightTradeMascot}
          />

          {/* Icon and text */}
          <div className="z-10 flex flex-col items-center justify-center">
            <Image
              alt="import"
              className="object-contain mb-1"
              height={30}
              src={RobloxImport}
              width={30}
            />
            <p className="text-white text-sm font-medium text-center">
              {t.rich("PAGES.TRADE.COMMON.IMPORT_INVENTORY", {
                br: () => <br />,
              })}
            </p>
          </div>
        </div>
      </button>

      <InventoryRequestModal
        botInfo={botInfo}
        isOpen={isModalOpen}
        onClose={handleCloseModal}
      />
    </>
  );
}
