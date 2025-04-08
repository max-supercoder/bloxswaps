import { Trade, TradeItem } from '@bloxswaps/database';
import { Expose, Type } from 'class-transformer';
import { TradeResponseBotDto } from './create-trade-response.dto';

export class TradeItemDetailsDto implements Partial<TradeItem> {
    @Expose()
    id: TradeItem['id'];

    @Expose()
    quantity: TradeItem['quantity'];

    // This will be mapped against the fetched items on FE
    @Expose()
    itemDetailsId: TradeItem['itemDetailsId'];

    @Expose()
    tradeRole: TradeItem['tradeRole'];

} 

export class TradeInfo {
    @Expose()
    id: Trade['id'];

    @Expose()
    userId: Trade['userId'];

    @Expose()
    status: Trade['status'];

    @Expose()
    createdAt: Trade['createdAt'];

    @Expose()
    @Type(() => TradeItemDetailsDto)
    items: TradeItemDetailsDto[];
}


export class DetailedTradeResponseDto {
    @Expose()
    @Type(() => TradeInfo)
    trade: TradeInfo;

    @Expose()
    @Type(() => TradeResponseBotDto)
    bot: TradeResponseBotDto;

    constructor(trade: TradeInfo, bot: TradeResponseBotDto) {
        // Create instances of the nested DTOs
        this.trade = trade;
        this.bot = bot;

    }
} 