/* eslint-disable @typescript-eslint/no-non-null-assertion */
import { Accordion, AccordionItem } from '@nextui-org/react';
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
}: {
  title: string;
  subtitle: string;
  body: string;
  isRight?: boolean;
}) {
  const { selectedSendItems, selectedReceiveItems } = useContext(ProductsContext);
  const [activeTab, setActiveTab] = useState(0);

  const headerContent = (
    <div
      className={clsx(
        'flex items-center justify-center gap-[10px]',
        isRight ? 'flex-row-reverse' : 'flex-row'
      )}
    >
      <div className=" h-5 w-5 flex items-center justify-center rounded-full bg-accent">
        <p className="text-center text-white text-xs font-bold font-rubik flex items-center gap-1">
          2
        </p>
      </div>

      <div
        className={clsx(
          'gap-[5px] flex items-center justify-center',
          isRight ? 'flex-row' : 'flex-row-reverse'
        )}
      >
        <ShoppingBag />
        <div className="text-right text-white text-sm font-semibold font-rubik">$0.00</div>
      </div>
    </div>
  );

  return (
    <div className="w-full overflow-hidden">
      <div className="bg-black w-full pt-2 px-4 min-[912px]:px-0">
        <Accordion
          isCompact
          className="px-0"
          defaultExpandedKeys={['1']}
          style={{ paddingLeft: 0, paddingRight: 0 }}
        >
          <AccordionItem
            key="1"
            aria-label={title}
            classNames={{
              base: 'bg-dark rounded-b-md rounded-t-md min-[912px]:rounded-bl-0 min-[912px]:rounded-b-none min-[912px]:rounded-t-md px-0',
              title: 'px-0',
              trigger: clsx(
                'px-2 py-0 h-[50px] shadow-lg shadow-black/70',
                isRight ? 'flex-row' : 'flex-row-reverse'
              ),
              content: 'p-0',
            }}
            title={
              <div
                className={clsx(
                  'w-full flex justify-between items-center',
                  isRight ? 'flex-row-reverse' : 'flex-row'
                )}
              >
                <div
                  className={clsx(
                    'text-white text-sm font-semibold font-rubik',
                    isRight ? 'flex-row-reverse' : 'flex-row'
                  )}
                >
                  {title}
                </div>
                {headerContent}
              </div>
            }
          >
            {(isRight ? selectedReceiveItems : selectedSendItems).length === 0 ? (
              <div
                className={clsx(
                  'min-[912px]:flex hidden h-[168px] z-10 relative w-full justify-center flex-col overflow-hidden px-7',
                  isRight ? 'items-end' : 'items-start'
                )}
              >
                <div className="text-white text-lg font-bold text-center font-rubik">{title}</div>
                <div className="text-slate-500 text-xs font-medium font-rubik">{subtitle}</div>
                <div className="text-slate-500/60 text-xs font-normal font-rubik">{body}</div>

                <div
                  className={clsx(
                    'bg-custom-radial  absolute bottom-0 h-full w-[274px]',
                    isRight ? 'left-0 transform-gpu rotate-180' : 'right-0'
                  )}
                />

                <Image
                  alt="trade-mascot"
                  className={clsx(
                    'h-[261px] w-[268px] mix-blend-color-dodge object-cover rounded-xl opacity-30 absolute bottom-[-85px] z-10',
                    !isRight ? 'right-[-16px]' : 'left-[-16px]'
                  )}
                  height={261}
                  src={isRight ? RightTradeMascot : LeftTradeMascot}
                  width={268}
                />
                <div
                  className={clsx(
                    'w-full h-[3px] bg-bright-red absolute bottom-0 left-0',
                    !isRight ? 'rotate-0 rounded-b-md' : 'rotate-180 rounded-t-md'
                  )}
                />
              </div>
            ) : (
              <div className="p-4 overflow-y-scroll w-full grid grid-cols-[repeat(auto-fill,minmax(100px,_1fr))] min-[912px]:grid-cols-[repeat(auto-fill,minmax(118.6px,_1fr))] items-center gap-2 justify-center max-h-[180px]">
                {isRight
                  ? selectedReceiveItems.map((item, index) => (
                      <ItemCard key={index} isInOffer={true} isRight={true} item={item} />
                    ))
                  : selectedSendItems.map((item, index) => (
                      <ItemCard key={index} isInOffer={true} item={item} />
                    ))}
              </div>
            )}
          </AccordionItem>
        </Accordion>
      </div>

      <SearchCard
        activeTab={activeTab}
        isRight={isRight}
        tabs={['Your skins', 'All skins']}
        onTabChange={(index) => {
          setActiveTab(index);
        }}
      />
      {!isRight && (
        <div className="px-4 w-full block min-[1216px]:hidden bg-dark pb-2">
          <ToggleBar
            activeTab={activeTab}
            tabs={['My skins', 'All skins']}
            onTabChange={(index) => {
              setActiveTab(index);
            }}
          />
        </div>
      )}
    </div>
  );
}
