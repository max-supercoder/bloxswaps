/* eslint-disable @typescript-eslint/no-non-null-assertion */
import { Accordion, AccordionItem } from "@nextui-org/react";
import LeftTradeMascot from '@web/public/images/offer-trade-bg.png';
import RightTradeMascot from '@web/public/images/receive-trade-bg.png';
import ShoppingBag from '@web/src/components/icons/ShoppingBag';
import ItemCard from '@web/src/components/item/ItemCard';
import SearchCard from '@web/src/components/trade/SearchCard';
import ToggleBar from '@web/src/components/trade/ToggleBar';
import ProductsContext from '@web/src/hooks/products';
import clsx from 'clsx';
import Image from 'next/image';
import { useContext, useState } from 'react';

export default function OfferTradeCard({
  title,
  subtitle,
  isRight,
  body,
  onExpandedChange
}: {
  title: string,
  subtitle: string,
  body: string,
  isRight?: boolean,
  onExpandedChange?: (isExpanded: boolean) => void
}) {
  const { selectedSendItems, selectedReceiveItems } = useContext(ProductsContext);
  const [activeTab, setActiveTab] = useState(0);

  const headerContent = (
    <div className={clsx("flex items-center justify-center gap-[10px]", isRight ? 'flex-row-reverse' : 'flex-row')}>
      <div className="p-[5px] min-w-6 flex items-center justify-center rounded-[5px] bg-accent">
        <p className="text-center text-white text-xs font-bold font-rubik flex items-center gap-1">
          0
          <span className="text-white text-xs font-bold font-rubik min-[912px]:block hidden"> Items</span>
        </p>
      </div>

      <div className="gap-[5px] flex items-center justify-center">
        <ShoppingBag />
        <div className="text-right text-white text-sm font-semibold font-rubik">$0.00</div>
      </div>
    </div>
  );

  return (
    <div className='w-full overflow-hidden'>
      <div className="bg-black w-full pt-2 px-4 min-[912px]:px-0">
        <Accordion
          className="px-0"
          defaultExpandedKeys={["1"]}
          onExpandedChange={(keys) => {
            onExpandedChange?.(keys.has("1"));
          }}
          style={{ paddingLeft: 0, paddingRight: 0 }}
        >
          <AccordionItem
            key="1"
            aria-label={title}
            title={
              <div className={clsx("w-full flex justify-between items-center", isRight ? 'flex-row-reverse' : 'flex-row')}>
                <div className={clsx("text-white text-sm font-semibold font-rubik", isRight ? 'flex-row-reverse' : 'flex-row')}>{title}</div>
                {headerContent}
              </div>
            }
            classNames={{
              base: "bg-dark rounded-b-md rounded-t-md min-[912px]:rounded-bl-0 min-[912px]:rounded-b-none min-[912px]:rounded-t-md px-0",
              title: "px-0",
              trigger: "px-2 py-0 h-[50px]",
              content: "p-0"
            }}
          >
            {(isRight ? selectedReceiveItems : selectedSendItems).length === 0 ? (
              <div className={clsx("min-[912px]:flex hidden h-[168px] z-10 relative w-full justify-center flex-col overflow-hidden px-7", isRight ? 'items-end' : 'items-start')}>
                <div className="text-white text-lg font-bold text-center font-rubik">{title}</div>
                <div className="text-slate-500 text-xs font-medium font-rubik">{subtitle}</div>
                <div className="text-slate-500/60 text-xs font-normal font-rubik">{body}</div>

                <div className={clsx("bg-custom-radial  absolute bottom-0 h-full w-[274px]", isRight ? 'left-0 transform-gpu rotate-180' : 'right-0')}></div>

                <Image
                  width={268}
                  height={261}
                  src={isRight ? RightTradeMascot : LeftTradeMascot}
                  alt='trade-mascot'
                  className={clsx('h-[261px] w-[268px] mix-blend-color-dodge object-cover rounded-xl opacity-30 absolute bottom-[-85px] z-10', !isRight ? 'right-[-16px]' : 'left-[-16px]')}
                />
                <div className={clsx("w-full h-[3px] bg-bright-red absolute bottom-0 left-0", !isRight ? 'rotate-0 rounded-b-md' : 'rotate-180 rounded-t-md')}></div>
              </div>
            ) :
              <div className="p-4 overflow-y-scroll w-full grid grid-cols-[repeat(auto-fill,minmax(100px,_1fr))] min-[912px]:grid-cols-[repeat(auto-fill,minmax(118.6px,_1fr))] items-center gap-2 justify-center max-h-[180px]">
                {isRight ? selectedReceiveItems.map((item, index) => (
                  <ItemCard key={index} item={item} isInOffer={true} isRight={true} />
                ))
                  : selectedSendItems.map((item, index) => (
                    <ItemCard key={index} item={item} isInOffer={true} />
                  ))
                }
              </div>
            }
          </AccordionItem>
        </Accordion>
      </div>

      <SearchCard isRight={isRight !== null} tabs={['Your skins', 'All skins']} activeTab={activeTab} onTabChange={(index) => { setActiveTab(index) }} />
      {!isRight && <div className="px-4 w-full block min-[1216px]:hidden bg-dark">
        <ToggleBar tabs={['My skins', 'All skins']} activeTab={activeTab} onTabChange={(index) => { setActiveTab(index) }} />
      </div>}
    </div>
  )
}

