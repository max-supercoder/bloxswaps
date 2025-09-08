import { Avatar, Button, cn } from '@heroui/react';
import Mascot from '@web/public/images/fallbackItemImage.png';
import JoinLobbyIcon from '@web/src/components/ui/icons/svgs/join-lobby.svg';
import ModalContainer from '@web/src/components/ui/modals/ModalContainer';
import { useIsMobile } from '@web/src/hooks/useDeviceType';
import { useTradeStore } from '@web/src/stores/trade';
import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { memo, useCallback, useMemo, useState } from 'react';
interface IStartTradeModal {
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
          <Image alt={title} className="object-cover w-7 h-7" height={150} src={icon} width={150} />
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
  onClose,
}: {
  selectedIndex: number;
  setSelectedIndex: (value: number) => void;
  onClose: () => void;
}) => {
  const t = useTranslations();
  const [localSelectedIndex, setLocalSelectedIndex] = useState<number>(selectedIndex);
  const { activeBot } = useTradeStore();
  const isMobile = useIsMobile();

  const botName = useMemo(() => {
    return activeBot?.name || 'BLOXSWAP_BOT';
  }, [activeBot]);

  const botAvatar = useMemo(() => {
    return activeBot?.image || '';
  }, [activeBot]);

  const linkCode = useMemo(() => {
    if (!activeBot) return false;

    if (isMobile) {
      // Mobile deeplink for Roblox
      return `roblox://experiences/start?placeId=142823291&linkCode=${activeBot.linkCode}`;
    } else {
      // Web link for desktop
      return `https://www.roblox.com/games/142823291/Murder-Mystery-2?privateServerLinkCode=${activeBot.linkCode}#!/game-instances`;
    }
  }, [activeBot, isMobile]);

  const profileLink = useMemo(() => {
    if (!activeBot) return false;

    if (isMobile) {
      // Mobile deeplink for Roblox profile
      return `roblox://navigation/profile_card?userId=${activeBot.id}`;
    } else {
      // Web link for desktop
      return `https://www.roblox.com/users/${activeBot.id}/profile`;
    }
  }, [activeBot, isMobile]);

  const handleJoinLobby = useCallback(() => {
    if (linkCode) {
      window.open(linkCode, '_blank');
    }
  }, [linkCode]);

  const handleAddBot = useCallback(() => {
    if (activeBot && profileLink) {
      window.open(profileLink, '_blank');
    }
  }, [activeBot, profileLink]);

  const handleNextButton = useCallback(() => {
    if (localSelectedIndex === 0) {
      handleJoinLobby();
    } else if (localSelectedIndex === 1) {
      handleAddBot();
    }
    onClose();
  }, [localSelectedIndex, handleJoinLobby, handleAddBot, onClose]);

  return (
    <div className="w-full flex flex-col items-center justify-start gap-8">
      <div className="w-full flex gap-4 items-start flex-col">
        <BorderedCard
          description={t('PAGES.TRADE.JOIN_TRADE_LOBBY.RECOMMENDED_FOR_13_PLUS_PLAYERS')}
          icon={JoinLobbyIcon}
          isSelected={localSelectedIndex === 0}
          title={t('PAGES.TRADE.JOIN_TRADE_LOBBY.JOIN_PRIVATE_LOBBY')}
          onSelect={() => setLocalSelectedIndex(0)}
        />
        <BorderedCard
          description={t('PAGES.TRADE.JOIN_TRADE_LOBBY.JOIN_VIA_PROFILE_OR_PRIVATE_SERVERS')}
          icon={botAvatar || Mascot.src}
          isSelected={localSelectedIndex === 1}
          title={t('PAGES.TRADE.JOIN_TRADE_LOBBY.ADD_BOT_TO_FRIENDS', {
            botName,
          })}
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
        disabled={localSelectedIndex === -1}
        onPress={handleNextButton}
      >
        <p
          className={cn(
            localSelectedIndex !== -1 ? 'text-white' : 'text-white/70',
            ' text-[13px] font-semibold '
          )}
        >
          {t('COMMON.NEXT')}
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
  const t = useTranslations();
  const { activeBot } = useTradeStore();
  return (
    <div className="w-full flex flex-col items-start justify-center gap-4">
      <p className="text-white text-sm font-semibold ">
        {selectedIndex === 0 ? 'Join Private Lobby' : 'Add Roblox BOT into Friends'}
      </p>
      <div className="w-full p-4 bg-white/5 rounded-md border border-zinc-500 flex-col justify-start items-start gap-6 inline-flex">
        <div className="w-full flex-col justify-start items-start gap-1.5 flex">
          <p className="text-white text-sm font-semibold  ">{t('COMMON.HOW_IT_WORKS')}</p>
          <ol
            className=" pl-4 list-decimal text-white/70 text-xs font-light  leading-[17px]"
            type="1"
          >
            <li>
              {t('COMMON.CLICK')} {activeBot?.name || 'BLOXSWAP_BOT'}
            </li>
            <li> {t('PAGES.TRADE.JOIN_TRADE_LOBBY.JOIN_OR_ADD.LIST.1')} </li>
            <li>
              {t('PAGES.TRADE.JOIN_TRADE_LOBBY.JOIN_OR_ADD.LIST.2', {
                friendRequest: t('PAGES.TRADE.JOIN_TRADE_LOBBY.I_VE_SENT_FRIEND_REQUEST'),
              })}
            </li>
          </ol>
          {selectedIndex === 1 && (
            <div className="w-full mt-2 flex flex-col justify-center items-start gap-[6px]">
              <div className="px-2 py-[11px] justify-center items-center gap-2 grid grid-cols-[24px_1fr_16px] bg-btn-grad w-full rounded-lg">
                <Avatar
                  alt={activeBot?.name || 'BLOXSWAP_BOT'}
                  className="w-7 h-7 object-cover"
                  src={activeBot?.image || ''}
                />
                <p className="text-white text-[13px] font-semibold ">
                  {activeBot?.name || 'BLOXSWAP_BOT'}
                </p>
                <ArrowRight height={16} width={16} />
              </div>
              <p className="text-white/70 text-xs font-light  leading-[17px]">
                {t('PAGES.TRADE.JOIN_TRADE_LOBBY.ENSURE_YOU_ARE_TRADING_WITH_OUR_BOTS')}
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
          <p className=" text-white text-sm font-semibold ">
            {t('PAGES.TRADE.JOIN_TRADE_LOBBY.TRY_ANOTHER_VERSION')}
          </p>
        </Button>
        <Button
          aria-label="Join"
          className="order-0 min-[786px]:order-1 w-full px-[18px] h-10 bg-btn-grad rounded-md shadow justify-center items-center flex"
          onPress={onJoin}
        >
          <p className="text-white text-sm font-semibold ">
            {t('PAGES.TRADE.JOIN_TRADE_LOBBY.I_VE_SENT_FRIEND_REQUEST')}
          </p>
        </Button>
      </div>
    </div>
  );
};

enum selectTab {
  SELECT_TAB = -1,
  JOIN_LOBBY = 0,
  ADD_BOT = 1,
}

const JoinTradeLobbyModal = function JoinTradeLobbyModal({
  isDrawerOpened,
  onOpenChange,
  onClose,
}: IStartTradeModal) {
  const t = useTranslations();
  const [selectedTab, setSelectedTab] = useState<selectTab>(selectTab.SELECT_TAB);

  const handleJoin = useCallback(() => {
    // If trade items are provided, create the trade
  }, [onClose]);

  const handleBack = useCallback(() => {
    setSelectedTab(selectTab.SELECT_TAB);
  }, []);

  return (
    <ModalContainer
      hideCloseButton
      backdrop="opaque"
      classes="flex justify-end min-[786px]:justify-center items-center relative max-w-max"
      isDismissable={false}
      isDrawerOpened={isDrawerOpened}
      onClose={onClose}
      onOpenChange={onOpenChange}
    >
      <div className="w-full max-w-auto min-[786px]:max-w-[570px] h-fit p-4 min-[786px]:p-6 bg-gray-900 rounded-lg flex-col justify-center items-start gap-8 flex">
        <div className="w-full grid justify-center items-start grid-cols-[1fr_22px] gap-4 min-[786px]:gap-16">
          <div className="flex-col justify-start items-start gap-3 flex">
            <p className="text-white text-lg font-bold ">
              {t('PAGES.TRADE.JOIN_TRADE_LOBBY.TITLE')}
            </p>
            <p className="text-white/70 text-sm font-normal ">
              {t('PAGES.TRADE.JOIN_TRADE_LOBBY.DESCRIPTION')}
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
        {selectedTab === selectTab.SELECT_TAB ? (
          <ChooseLobby
            selectedIndex={selectedTab}
            setSelectedIndex={setSelectedTab}
            onClose={onClose}
          />
        ) : (
          <JoinOrAdd selectedIndex={selectedTab} onBack={handleBack} onJoin={handleJoin} />
        )}
      </div>
    </ModalContainer>
  );
};

export default memo(JoinTradeLobbyModal);
