import { TradeItem } from '@bloxswaps/database';
import { Expose, Type } from 'class-transformer';
import { ItemResponseDto } from '../../item/dto/item-response.dto'; // Corrected path

export class TradeItemDetailsDto implements Partial<TradeItem> {
    @Expose()
    id: TradeItem['id'];

    @Expose()
    quantity: TradeItem['quantity'];

    @Expose()
    tradeId: TradeItem['tradeId'];

    // This will be mapped against the fetched items on FE
    @Expose()
    itemDetailsId: TradeItem['itemDetailsId'];

    @Expose()
    tradeRole: TradeItem['tradeRole'];

    @Expose()
    @Type(() => ItemResponseDto)
    itemDetails: ItemResponseDto;
} 