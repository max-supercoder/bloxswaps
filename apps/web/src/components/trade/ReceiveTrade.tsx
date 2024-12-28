/* eslint-disable @typescript-eslint/no-non-null-assertion */
import { data, Item } from '@web/src/app/(translated)/[locale]/trade/client';
import ItemCard from '@web/src/components/item/ItemCard';
import OfferTradeCard from '@web/src/components/trade/OfferTradeCard';
import { useProductsContext } from '@web/src/hooks/products';
import { motion } from 'framer-motion';
import { useState } from 'react';
import { VirtuosoGrid } from 'react-virtuoso';

import { CustomScroller } from './CustomScroller';

export default function ReceiveTrade() {
    const { selectedReceiveItems, setSelectedReceiveItems } = useProductsContext();
    const [isAccordionExpanded, setIsAccordionExpanded] = useState(true);

    const handleUpdateReceiveItems = (item: Item) => {
        setSelectedReceiveItems([...selectedReceiveItems, item]);
    };

    return (
        <div className='h-full flex flex-col overflow-hidden'>
            <div className='flex-shrink-0'>
                <OfferTradeCard
                    title='Your Receive'
                    subtitle='Choose the items you want to receive from our inventory.'
                    body='Pick your dream MM2 items from the right to complete the trade.'
                    isRight={true}
                    onExpandedChange={setIsAccordionExpanded}
                />
            </div>
            <div className="flex-1 pt-2">
                <VirtuosoGrid
                    className='h-full'
                    totalCount={data.length}
                    components={{ Scroller: CustomScroller }}
                    itemContent={(index) =>
                        index <= 14 ? (
                            <motion.div
                                initial={{ opacity: 0, scale: 0.3 }}
                                animate={{ opacity: 1, scale: 1 }}
                                key={`${data[index].item.title}-${index}`}
                                transition={{
                                    duration: index * 0.05,
                                    ease: 'easeIn',
                                }}
                                className='h-full w-full'
                            >
                                <ItemCard
                                    onClick={(item) =>
                                        handleUpdateReceiveItems(item)
                                    }
                                    item={data[index].item}
                                    isRight={true}
                                    key={`${data[index].item.title}-${index}`}
                                />
                            </motion.div>
                        ) : (
                            <div className='h-full w-full'>
                                <ItemCard
                                    onClick={(item) =>
                                        handleUpdateReceiveItems(item)
                                    }
                                    key={index}
                                    item={data[index].item}
                                    isRight={true}
                                />
                            </div>
                        )
                    }
                    listClassName='grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] [grid-auto-rows:200px] gap-2 place-items-start'
                    itemClassName='shadow-md h-full w-full'
                />
            </div>
        </div>
    );
}
