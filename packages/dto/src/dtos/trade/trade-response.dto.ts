import { Trade } from '@bloxswaps/database';
import { Expose, Type } from 'class-transformer';
import { BotTradeResponseDto } from './bot-trade-response';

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
  updatedAt: Trade['updatedAt'];

  @Expose()
  userItemsValue: Trade['userItemsValue'];

  @Expose()
  appItemsValue: Trade['appItemsValue'];

  @Expose()
  @Type(() => BotTradeResponseDto)
  botTrades: BotTradeResponseDto[];
}
