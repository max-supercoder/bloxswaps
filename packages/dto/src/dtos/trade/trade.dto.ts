import { Trade, TradeRole } from '@bloxswaps/database';
import { Expose, Type } from 'class-transformer';
import { TradeItemDto } from './create-trade.dto';

export class TradeItemWithRoleDto extends TradeItemDto {
  @Expose()
  tradeRole: TradeRole;
}

export class TradeDto implements Partial<Trade> {
  @Expose()
  id: Trade['id'];

  @Expose()
  userId: Trade['userId'];

  @Expose()
  status: Trade['status'];

  @Expose()
  createdAt: Trade['createdAt'];

  @Expose()
  @Type(() => TradeItemWithRoleDto)
  items: TradeItemWithRoleDto[];
}
