/* eslint-disable @typescript-eslint/no-non-null-assertion */
import { Button, Link } from '@nextui-org/react';
import RobloxIcon from '@web/src/components/icons/svgs/roblox.svg';
import ImportCard from '@web/src/components/trade/ImportCard';
import OfferTradeCard from '@web/src/components/trade/OfferTradeCard';
import TrustPilotBadge from '@web/src/components/trustpilot/TrustPilotBadge';
import { data } from '@web/src/data/mockData';
import { useAuthContext } from '@web/src/hooks/auth';
import Image from 'next/image';
import { memo, useCallback, useMemo, useState } from 'react';

import TradeGrid from './TradeGrid';

const LoginButton = memo(function LoginButton() {
  return (
    <Link href={`${process.env.NEXT_PUBLIC_API_BASE_URI}/auth/login`}>
      <Button
        aria-label="sign in via roblox"
        className="w-full py-[16px] bg-btn-grad border-[#fa4257] border-1 rounded-md shadow justify-center items-center flex"
      >
        <Image alt="roblox-logo" height={18} src={RobloxIcon} width={18} />
        <div className="text-white text-[13px] leading-4 font-semibold font-rubik">
          Sign In via Roblox
        </div>
      </Button>
    </Link>
  );
});

const LogInView = memo(function LogInView() {
  const [trustpilotData] = useState({
    numberOfReviews: 0,
    stars: 0,
  });

  return (
    <div className="w-full h-full pt-2">
      <div className="w-full h-full flex items-center max-h-auto bg-login bg-cover min-[912px]:py-0 py-5">
        <div className="w-[75%] m-auto flex flex-col gap-3.5 items-center justify-center">
          <Image
            alt="bloxswaps-logo"
            className="object-cover h-[20px] w-[117px]"
            height={117}
            src="/svg/Logo.svg"
            width={20}
          />
          <p className="text-center text-white text-[22px] font-bold font-rubik capitalize">
            Trade Your MM2 Weapons Instantly
          </p>
          <p className="text-center text-white/70 text-sm font-normal font-rubik">
            Login to view your MM2 inventory. Select weapons that you want to trade for your dream
            MM2 items. Choose from thousands of items to receive instantly from our bots inventory.
          </p>
          <LoginButton />
          <div className="flex items-center justify-center w-[75%]">
            <TrustPilotBadge
              numberOfReviews={trustpilotData.numberOfReviews}
              stars={trustpilotData.stars}
            />
          </div>
        </div>
      </div>
    </div>
  );
});

const TradeView = memo(function TradeView() {
  const handleImportClick = useCallback(() => {
    // set
  }, []);

  return (
    <div className="flex-1 pt-2">
      <TradeGrid customFirstItem={<ImportCard onClick={handleImportClick} />} data={data} />
    </div>
  );
});

export default memo(function SendTrade() {
  const { isLoggedIn } = useAuthContext();

  const offerCardProps = useMemo(
    () => ({
      body: 'Browse your items on the left to start building your offer.',
      subtitle: 'Add the items you want to trade from your inventory.',
      title: 'You Offer',
    }),
    []
  );

  return (
    <div className="h-full flex flex-col">
      <div className="flex-shrink-0 hidden lg:flex">
        <OfferTradeCard {...offerCardProps} />
      </div>
      {isLoggedIn !== 1 ? <LogInView /> : <TradeView />}
    </div>
  );
});
