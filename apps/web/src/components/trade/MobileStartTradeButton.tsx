import { Button } from '@nextui-org/react';
import Logo from '@web/src/components/header/Logo';
import React from 'react';

interface MobileStartTradeButtonProps {
  onClick: () => void;
}

const MobileStartTradeButton: React.FC<MobileStartTradeButtonProps> = ({ onClick }) => {
  return (
    <div className="w-full absolute min-[786px]:block z-20 bottom-0 left-0 p-4 flex items-center justify-center">
      <Button
        aria-label="start-trade"
        className="max-w-[220px] w-full m-auto py-[16px] bg-btn-grad rounded-md shadow justify-center items-center flex"
        variant="bordered"
        onPress={onClick}
      >
        <Logo />
        <div className="text-white text-[13px] leading-4 font-semibold font-rubik">Start Trade</div>
      </Button>
    </div>
  );
};

export default MobileStartTradeButton;
