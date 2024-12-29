/* eslint-disable @typescript-eslint/no-non-null-assertion */
import { data, Item } from '@web/src/app/(translated)/[locale]/trade/client';
import OfferTradeCard from '@web/src/components/trade/OfferTradeCard';
import { useProductsContext } from '@web/src/hooks/products';

import TradeGrid from './TradeGrid';

export default function ReceiveTrade() {
    const { selectedReceiveItems, setSelectedReceiveItems } = useProductsContext();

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
                />
            </div>
            <div className="flex-1 pt-2">
                <TradeGrid
                    data={data}
                    onItemClick={handleUpdateReceiveItems}
                    isRight={true}
                    animateItems={true}
                />
            </div>
        </div>
    );
}
