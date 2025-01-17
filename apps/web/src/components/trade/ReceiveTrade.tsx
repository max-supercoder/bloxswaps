/* eslint-disable @typescript-eslint/no-non-null-assertion */
import OfferTradeCard from '@web/src/components/trade/OfferTradeCard';
import { data } from '@web/src/data/mockData';

import TradeGrid from './TradeGrid';

export default function ReceiveTrade() {
  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="flex-shrink-0 hidden lg:flex">
        <OfferTradeCard
          body="Pick your dream MM2 items from the right to complete the trade."
          isRight={true}
          subtitle="Choose the items you want to receive from our inventory."
          title="Your Receive"
        />
      </div>
      <div className="flex-1 pt-2">
        <TradeGrid animateItems={true} data={data} isRight={true} />
      </div>
    </div>
  );
}
