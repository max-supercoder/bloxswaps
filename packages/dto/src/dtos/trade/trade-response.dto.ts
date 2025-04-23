import { Trade } from '@bloxswaps/database';
import { Expose, Type } from 'class-transformer';
import { TradeItemResponseDto } from './trade-item-response.dto';

export class TradeResponseDto implements Partial<Trade> {
  @Expose()
  id: Trade['id'];

  @Expose()
  userId: Trade['userId'];

  @Expose()
  status: Trade['status'];

  @Expose()
  createdAt: Trade['createdAt'];

  @Expose()
  @Type(() => TradeItemResponseDto)
  items: TradeItemResponseDto[];
}
