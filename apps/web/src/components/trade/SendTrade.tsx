/* eslint-disable @typescript-eslint/no-non-null-assertion */
import { Button, Link } from '@nextui-org/react';
import { data, Item } from '@web/src/app/(translated)/[locale]/trade/client';
import RobloxIcon from '@web/src/components/icons/svgs/roblox.svg';
import ItemCard from '@web/src/components/item/ItemCard';
import ImportCard from '@web/src/components/trade/ImportCard';
import OfferTradeCard from '@web/src/components/trade/OfferTradeCard';
import TrustPilotBadge from '@web/src/components/trustpilot/TrustPilotBadge';
import { useAuthContext } from '@web/src/hooks/auth';
import { useProductsContext } from '@web/src/hooks/products';
import renderErrors from '@web/src/utls/toast/renderError';
import axios from 'axios';
import Image from 'next/image';
import { useEffect, useState } from 'react';

export default function SendTrade() {
  const { isLoggedIn } = useAuthContext();
  const { selectedSendItems, setSelectedSendItems } = useProductsContext();
  const [isAccordionExpanded, setIsAccordionExpanded] = useState(true);

  const handleUpdateSentItems = (item: Item) => {
    setSelectedSendItems([...selectedSendItems, item]);
  };

  const LogInView = () => {
    const [trustpilotData, setTrustpilotData] = useState({
      numberOfReviews: 0,
      stars: 0,
    });

    const getTrustpilotBadgeData = async () => {
      try {
        const res = await axios(
          // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
          process.env.NEXT_PUBLIC_API_BASE_URI! + '/trustpilot',
        );
        setTrustpilotData({
          numberOfReviews: res.data.numberOfReviews,
          stars: res.data.stars,
        });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } catch (e: any) {
        renderErrors(
          'Error while fetching trustpilot badge data',
          e?.message,
        );
      }
    };

    useEffect(() => {
      // getTrustpilotBadgeData();
    }, []);

    return (
      <div className='w-full h-full pt-2'>
        <div className='w-full h-full flex items-center max-h-auto bg-login bg-cover min-[912px]:py-0 py-5'>
          <div className='w-[75%] m-auto flex flex-col gap-3.5 items-center justify-center'>
            <Image
              src='/svg/Logo.svg'
              alt='bloxswaps-logo'
              height={117}
              width={20}
              className='object-cover h-[20px] w-[117px]'
            />
            <p className='text-center text-white text-[22px] font-bold font-rubik capitalize'>
              Trade Your MM2 Weapons Instantly
            </p>
            <p className='text-center text-white/70 text-sm font-normal font-rubik'>
              Login to view your MM2 inventory. Select weapons
              that you want to trade for your dream MM2 items.
              Choose from thousands of items to receive instantly
              from our bots inventory.{' '}
            </p>
            <Link
              href={`${process.env.NEXT_PUBLIC_API_BASE_URI}/auth/login`}
            >
              <Button
                aria-label='sign in via roblox'
                className='w-full py-[16px] bg-btn-grad rounded-md shadow justify-center items-center flex'
                variant='bordered'
              >
                <Image
                  src={RobloxIcon}
                  width={18}
                  height={18}
                  alt='roblox-logo'
                />
                <div className='text-white text-[13px] leading-4 font-semibold font-rubik'>
                  Sign In via Roblox
                </div>
              </Button>
            </Link>
            <div className='flex items-center justify-center w-[75%]'>
              <TrustPilotBadge
                stars={trustpilotData.stars}
                numberOfReviews={trustpilotData.numberOfReviews}
              />
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className='h-full flex flex-col'>
      <div className='flex-shrink-0'>
        <OfferTradeCard
          title='You Offer'
          subtitle='Add the items you want to trade from your inventory.'
          body='Browse your items on the left to start building your offer.'
          onExpandedChange={setIsAccordionExpanded}
        />
      </div>
      {isLoggedIn !== 1 ? (
        <LogInView />
      ) : (
        <div className='flex-1 p-4 overflow-y-auto bg-dark'>
          <div className='grid grid-cols-[repeat(auto-fill,minmax(100px,_1fr))] min-[912px]:grid-cols-[repeat(auto-fill,minmax(118.6px,_1fr))] items-start gap-2'>
            {data.map((itemData, index: number) => {
              return index === 0 ? (
                <ImportCard
                  onClick={() => {
                    //set
                  }}
                />
              ) : (
                <ItemCard
                  onClick={(item) =>
                    handleUpdateSentItems(item)
                  }
                  key={index - 1}
                  item={itemData.item}
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
