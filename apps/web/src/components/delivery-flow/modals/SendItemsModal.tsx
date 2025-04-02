import { Button, cn } from '@heroui/react';
import AnimatedImage from '@web/src/components/common/AnimatedImage';
import AddRobloxIcon from '@web/src/components/icons/svgs/add-roblox.svg';
import JoinLobbyIcon from '@web/src/components/icons/svgs/join-lobby.svg';
import ModalContainer from '@web/src/components/modal/ModalContainer';
import { ArrowRight } from 'lucide-react';
import { useCallback, useState } from 'react';

interface ISendItemsModal {
  isDrawerOpened: boolean;
  onOpenChange: () => void;
  onClose: () => void;
}

const BorderedCard = ({
  title,
  description,
  icon,
  onSelect,
  isSelected,
}: {
  title: string;
  description: string;
  icon: string;
  onSelect?: () => void;
  isSelected?: boolean;
}) => {
  return (
    <Button
      aria-label={title}
      className="w-full p-4 bg-white/5 rounded-md border border-zinc-500 h-fit"
      onPress={onSelect}
    >
      <div className="grid grid-cols-[40px_1fr_16px] items-center justify-center gap-2 w-full">
        <div className="w-10 h-10 bg-white/5 rounded-md justify-center items-center gap-[13.33px] inline-flex">
          <AnimatedImage
            alt={title}
            animation="fade"
            className="object-cover w-5 h-5"
            height={20}
            src={icon}
            width={20}
          />
        </div>
        <div className="flex-col justify-start items-start gap-1.5 flex">
          <p className="text-white text-sm font-semibold font">{title}</p>
          <p className=" text-white/70 text-xs font-light ">{description}</p>
        </div>
        {isSelected ? (
          <div className="w-4 h-4 px-[4.27px] py-[5.33px] bg-red-500 rounded-[19.20px] shadow-inner flex-col justify-center items-center gap-[10.67px] inline-flex">
            <div className="w-1.5 h-1.5 relative bg-white rounded-3xl" />
          </div>
        ) : (
          <div className="w-4 h-4 px-[4.27px] py-[5.33px] rounded-[19.20px] border border-red-500" />
        )}
      </div>
    </Button>
  );
};

const ChooseLobby = ({
  selectedIndex,
  setSelectedIndex,
}: {
  selectedIndex: number;
  setSelectedIndex: (value: number) => void;
}) => {
  const [localSelectedIndex, setLocalSelectedIndex] = useState<number>(selectedIndex);
  return (
    <div className="w-full flex flex-col items-center justify-start gap-8">
      <div className="w-full flex gap-4 items-start flex-col">
        <BorderedCard
          description="Recommended for 13+ Players"
          icon={JoinLobbyIcon}
          isSelected={localSelectedIndex === 0}
          title="Join Private Lobby"
          onSelect={() => setLocalSelectedIndex(0)}
        />
        <BorderedCard
          description="Recommended for Under 13 Players"
          icon={AddRobloxIcon}
          isSelected={localSelectedIndex === 1}
          title="Add Roblox BOT into Friends"
          onSelect={() => setLocalSelectedIndex(1)}
        />
      </div>

      <Button
        aria-label="Next"
        className={cn(
          localSelectedIndex !== -1
            ? 'bg-btn-grad'
            : 'bg-gradient-to-r from-neutral-400 to-zinc-500 ',
          'w-full h-10 px-[18px] py-[11px] rounded-md shadow justify-center items-center flex'
        )}
        onPress={() => setSelectedIndex(localSelectedIndex)}
      >
        <p
          className={cn(
            localSelectedIndex !== -1 ? 'text-white' : 'text-white/70',
            ' text-[13px] font-semibold '
          )}
        >
          Next
        </p>
      </Button>
    </div>
  );
};

interface IJoinOrAdd {
  onBack: () => void;
  onJoin: () => void;
  selectedIndex: number;
}

const JoinOrAdd = ({ onBack, onJoin, selectedIndex }: IJoinOrAdd) => {
  return (
    <div className="w-full flex flex-col items-start justify-center gap-4">
      <p className="text-white text-sm font-semibold ">
        {' '}
        {selectedIndex === 0 ? 'Join Private Lobby' : 'Add Roblox BOT into Friends'}
      </p>
      <div className="w-full p-4 bg-white/5 rounded-md border border-zinc-500 flex-col justify-start items-start gap-6 inline-flex">
        <div className="w-full flex-col justify-start items-start gap-1.5 flex">
          <p className="text-white text-sm font-semibold  ">How it works</p>
          <ol
            className=" pl-4 list-decimal text-white/70 text-xs font-light  leading-[17px]"
            type="1"
          >
            <li> Click "Roblox Bot" </li>
            <li> Send Friend Request </li>
            <li> Return to this page and click "I've sent Friend Request"</li>
          </ol>
          {selectedIndex === 1 && (
            <div className="w-full mt-2 flex flex-col justify-center items-start gap-[6px]">
              <div className="px-2 py-[11px] justify-center items-center gap-2 grid grid-cols-[24px_1fr_16px] bg-btn-grad w-full rounded-lg">
                {
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    alt="Bot avatar"
                    className="w-6 h-6 rounded-full object-cover"
                    src="https://via.placeholder.com/40x36"
                  />
                }
                <p className="text-white text-[13px] font-semibold ">BLOXSWAP_BOT</p>
                <ArrowRight height={16} width={16} />
              </div>
              <p className="text-white/70 text-xs font-light  leading-[17px]">
                Ensure you are trading with our bots
              </p>
            </div>
          )}
        </div>
      </div>
      <div className="w-full grid items-center justify-stretch min-[786px]:justify-center mt-4 gap-4 grid-cols-none grid-rows-2 min-[786px]:grid-cols-[1fr_2fr] min-[786px]:grid-rows-none">
        <Button
          aria-label="Back"
          className="order-1 min-[786px]:order-0 w-full px-[18px] h-10 justify-center items-center flex rounded-md shadow border border-white"
          onPress={onBack}
        >
          <p className=" text-white text-sm font-semibold ">Try another version</p>
        </Button>
        <Button
          aria-label="Join"
          className="order-0 min-[786px]:order-1 w-full px-[18px] h-10 bg-btn-grad rounded-md shadow justify-center items-center flex"
          onPress={onJoin}
        >
          <p className="text-white text-sm font-semibold ">I&apos;ve sent Friend Request</p>
        </Button>
      </div>
    </div>
  );
};

const SendItemsModal = function SendItemsModal({
  isDrawerOpened,
  onOpenChange,
  onClose,
  tradeItems,
}: ISendItemsModal & {
  tradeItems?: {
    giveItems: Array<{ itemId: string; quantity: number }>;
    receiveItems: Array<{ itemId: string; quantity: number }>;
  };
}) {
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);

  const handleJoin = useCallback(() => {
    // If trade items are provided, create the trade
  }, [onClose]);

  const handleBack = useCallback(() => {
    setSelectedIndex(-1);
  }, []);

  return (
    <ModalContainer
      hideCloseButton
      classes="flex justify-end min-[786px]:justify-center items-center relative max-w-max"
      isDrawerOpened={isDrawerOpened}
      onClose={onClose}
      onOpenChange={onOpenChange}
    >
      <div className="w-full max-w-auto min-[786px]:max-w-[570px] h-fit p-4 min-[786px]:p-6 bg-gray-900 rounded-lg flex-col justify-center items-start gap-8 flex">
        <div className="w-full grid justify-center items-start grid-cols-[1fr_22px] gap-4 min-[786px]:gap-16">
          <div className="flex-col justify-start items-start gap-3 flex">
            <p className="text-white text-lg font-bold ">Send Items</p>
            <p className="text-white/70 text-sm font-normal ">
              We suggest 2 options to deposit. If one option doesn&apos;t work, try another one
            </p>
          </div>
          <Button
            aria-label="Close"
            className="w-[22px] h-[22px] p-0 min-w-[22px]"
            onPress={onClose}
          >
            <ArrowRight color="#ffffff" height={22} width={22} />
          </Button>
        </div>
        {selectedIndex === -1 ? (
          <ChooseLobby selectedIndex={selectedIndex} setSelectedIndex={setSelectedIndex} />
        ) : (
          <JoinOrAdd selectedIndex={selectedIndex} onBack={handleBack} onJoin={handleJoin} />
        )}
      </div>
    </ModalContainer>
  );
};

export default SendItemsModal;
