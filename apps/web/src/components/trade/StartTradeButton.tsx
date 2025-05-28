import { Button } from '@heroui/react';
import Logo from '@web/src/components/layout/header/Logo';
import { useTranslations } from 'next-intl';
import React from 'react';

interface StartTradeButtonProps {
  onPress: () => void;
}

const StartTradeButton: React.FC<StartTradeButtonProps> = ({ onPress }) => {
  const t = useTranslations();
  return (
    <div className="w-full absolute min-[786px]:block z-20 bottom-0 left-0 p-4 flex items-center justify-center">
      <Button
        aria-label="start-trade"
        className="max-w-[220px] w-full m-auto py-[16px] bg-btn-grad rounded-md shadow justify-center items-center flex"
        variant="bordered"
        onPress={onPress}
      >
        <Logo />
        <div className="text-white text-[13px] leading-4 font-semibold ">
          {t('PAGES.TRADE.START_TRADE')}
        </div>
      </Button>
    </div>
  );
};

export default StartTradeButton;
