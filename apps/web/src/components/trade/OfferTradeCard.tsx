import { Accordion, AccordionItem, cn, ScrollShadow } from '@nextui-org/react';
import LeftTradeMascot from '@web/public/images/offer-trade-bg.png';
import RightTradeMascot from '@web/public/images/receive-trade-bg.png';
import ShoppingBag from '@web/src/components/icons/ShoppingBag';
import Coin from '@web/src/components/icons/svgs/coin.svg';
import ItemCard from '@web/src/components/item/ItemCard';
import SearchCard from '@web/src/components/trade/SearchCard';
import ToggleBar from '@web/src/components/trade/ToggleBar';
import { useProductsStore } from '@web/src/hooks/products';
import clsx from 'clsx';
import { animate, motion } from 'framer-motion';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';

function Counter({ value, isRight }: { value: number; isRight?: boolean }) {
  const nodeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = nodeRef.current;
    if (!node) return;

    const animation = animate(Number(node.textContent || 0), value, {
      duration: 0.3,
      onUpdate: (latest) => {
        node.textContent = latest.toFixed(2);
      },
    });

    return () => animation.stop();
  }, [value]);

  return (
    <div
      ref={nodeRef}
      className={cn('max-w-[60px] min-w-10', isRight ? 'text-right' : 'text-left')}
    >
      0.00
    </div>
  );
}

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
  const { selectedSendItems, selectedReceiveItems } = useProductsStore();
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
          {isRight ? selectedReceiveItems.length : selectedSendItems.length}
        </p>
      </div>

      <div
        className={clsx(
          'gap-[5px] flex items-center justify-center',
          isRight ? 'flex-row' : 'flex-row-reverse'
        )}
      >
        <ShoppingBag />
        <div
          className={cn(
            'text-right text-white text-sm font-semibold font-rubik inline-flex items-center justify-center gap-1',
            isRight ? 'flex-row-reverse' : 'flex-row'
          )}
        >
          <Image alt="coin" className="w-4 h-4" src={Coin} />
          <motion.div
            className={cn(
              'text-white text-sm font-semibold font-rubik',
              isRight ? 'text-right' : 'text-left'
            )}
          >
            <Counter
              isRight={isRight}
              value={
                isRight
                  ? selectedReceiveItems.reduce((acc, item) => acc + item.price * item.quantity, 0)
                  : selectedSendItems.reduce((acc, item) => acc + item.price * item.quantity, 0)
              }
            />
          </motion.div>
        </div>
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
                'px-2 py-0 h-[50px] !shadow-lg !shadow-black/70',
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
            <ScrollShadow hideScrollBar className="h-[168px]" offset={10} size={20}>
              {(isRight ? selectedReceiveItems : selectedSendItems).length === 0 ? (
                <div
                  className={clsx(
                    'min-[912px]:flex hidden h-full z-10 relative w-full justify-center flex-col overflow-hidden px-7',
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
                <div className="h-full w-full grid grid-cols-[repeat(auto-fill,minmax(6rem,_1fr))] [grid-auto-rows:8rem] items-center gap-1 justify-center p-2">
                  {isRight
                    ? selectedReceiveItems.map((item, _index) => (
                        <ItemCard
                          key={`${item.title}-${item.rarity}`}
                          isInOffer={true}
                          isRight={true}
                          item={item}
                        />
                      ))
                    : selectedSendItems.map((item, _index) => (
                        <ItemCard
                          key={`${item.title}-${item.rarity}`}
                          isInOffer={true}
                          item={item}
                        />
                      ))}
                </div>
              )}
            </ScrollShadow>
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
