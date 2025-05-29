import { cn } from '@heroui/theme';
import RightTradeMascot from '@web/public/images/receive-trade-bg.png';
import ItemGlow from '@web/src/components/trade/cards/ItemCard/itemGlow';
import InventoryRequestModal from '@web/src/components/trade/modals/InventoryRequestModal';
import Pattern from '@web/src/components/ui/icons/Pattern';
import RobloxImport from '@web/src/components/ui/icons/svgs/import.svg';
import { useMakeInventoryRequest } from '@web/src/hooks/useInventory';
import { isAxiosError } from 'axios';
import Image from 'next/image';
import { useState } from 'react';
// eslint-disable-next-line unused-imports/no-unused-imports
import { BotResponseDto } from '@bloxswaps/dto/dist/dtos/bot/bot-response.dto';
import { addToast } from '@heroui/react';
import { useInventoryRequestPolling } from '@web/src/hooks/useInventoryRequestPolling';
import { useInventoryStore } from '@web/src/stores/inventory';
import { useTranslations } from 'next-intl';
interface IImportCard {
  onClick?: () => void;
}

/**
 * Import Card
 * @description This card acts as the import inventory button on the trade page, it opens the inventory request modal
 * It's placed as the first item of {@link SendTrade} grid
 * @param onClick - Callback function to handle click event
 * @returns ImportCard component
 */
export default function ImportCard({ onClick }: IImportCard) {
  const t = useTranslations();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { setInventoryRequest } = useInventoryStore();
  const [botInfo, setBotInfo] = useState<BotResponseDto | null>(null);
  const { startPolling } = useInventoryRequestPolling();
  const gradient = 'bg-gradient-to-tr from-bs-red/90 via-transparent to-black';
  const radialGradient = 'bg-radial-gradient-red/10';
  const glowColors = ['#FF0000', '#D70308', '#AA0000'];
  const { mutate: makeInventoryRequest, isLoading } = useMakeInventoryRequest(
    (data) => {
      // On success, show the modal
      setIsModalOpen(true);
      setBotInfo(data.bot);
      setInventoryRequest(data);
      startPolling();
    },
    (error) => {
      addToast({
        title: 'Failed to make inventory request',
        description: isAxiosError(error) ? error.response?.data.message : error.message,
        color: 'danger',
      });
    }
  );

  const handleClick = (
    event?: React.MouseEvent<HTMLDivElement> | React.KeyboardEvent<HTMLDivElement>
  ) => {
    // Check if the event is a keyboard event and if the key is not Enter or Space
    if (event && 'key' in event && event.key !== 'Enter' && event.key !== ' ') {
      return;
    }

    // Make the inventory request first
    makeInventoryRequest();

    // Call the onClick prop if provided
    if (onClick) {
      onClick();
    }
  };

  const handleCloseModal = (isRefresh?: boolean) => {
    setIsModalOpen(false);
    if (isRefresh) {
      window.location.reload();
    }
  };

  return (
    <>
      <div
        className={cn(
          'w-full h-full min-h-[147.99px] relative overflow-hidden rounded-md group py-[1.25px] pl-[1.25px]',
          isLoading && 'opacity-70 cursor-wait'
        )}
        role="button"
        tabIndex={0}
        onClick={handleClick}
        onKeyDown={handleClick}
      >
        <div className={`h-full w-full ${gradient} absolute inset-0`} />

        <div className="relative rounded-md transition-all duration-200 ease-in-out h-full w-full bg-black">
          <div
            className={`absolute inset-0 rounded-md opacity-10 group-hover:opacity-15 transition-all ${radialGradient} -scale-x-100 h-full w-full`}
          />
          <div
            className={`absolute left-0 top-0 rounded-md opacity-0 group-hover:opacity-10 transition-all bg-gradient-to-bl ${gradient} -scale-x-100 h-full w-full`}
          />
          <div
            className={`absolute left-0 top-0 rounded-md opacity-0 group-hover:opacity-10 transition-all bg-gradient-to-tl ${gradient} -scale-x-100 h-full w-full`}
          />
          <div
            className={`absolute inset-0 rounded-md opacity-15 group-hover:opacity-25 transition-all duration-300 ease-in-out ${gradient} -scale-x-100`}
          />

          <div className="absolute top-0 left-0 z-0 w-full h-full opacity-50">
            <Pattern className="w-full h-full" color="#D70308" />
          </div>

          <div className="w-full h-full relative z-10 flex flex-col m-auto items-center justify-center gap-2">
            <Image
              alt="roblox-import"
              className="object-contain h-12 w-12 transition-transform duration-300 ease-in-out group-hover:scale-110 group-hover:-rotate-45"
              src={RobloxImport}
            />
            <p className="text-white text-xl leading-5 font-medium  text-center">
              {t.rich('PAGES.TRADE.COMMON.IMPORT_INVENTORY', {
                break: (chunks) => <br />,
              })}
            </p>
          </div>
          <Image
            alt="right-trade-mascot"
            className="h-full w-full object-cover absolute inset-0 opacity-15"
            src={RightTradeMascot}
          />

          <div className="absolute inset-0 transition-all duration-300 ease-in-out opacity-5 group-hover:opacity-30 group-hover:-rotate-180 group-hover:blur-md -scale-x-100">
            <ItemGlow colors={glowColors} scale={0.8} />
          </div>
        </div>
      </div>

      <InventoryRequestModal botInfo={botInfo} isOpen={isModalOpen} onClose={handleCloseModal} />
    </>
  );
}
