import { Expose } from 'class-transformer';
import { TradeItem } from '@bloxswaps/database';

export class TradeItemResponseDto {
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
