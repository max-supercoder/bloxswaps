import { BotTrade, BotTradeStatus } from '@bloxswaps/database';
import { Expose, Type } from 'class-transformer';
import { BotResponseDto } from '../bot/bot-response.dto';
import { TradeItemResponseDto } from './trade-item-response.dto';

export class TradeBotStepDto {
  @Expose()
  id: BotTrade['id'];

  @Expose()
  executionOrder: number;

  @Expose()
  status: BotTradeStatus;

  @Expose()
  @Type(() => BotResponseDto)
  bot: BotResponseDto;

  @Expose()
  @Type(() => TradeItemResponseDto)
  items: TradeItemResponseDto[];

  constructor(
    id: BotTrade['id'],
    executionOrder: number,
    status: BotTradeStatus,
    bot: BotResponseDto,
    items: TradeItemResponseDto[]
  ) {
    this.id = id;
    this.executionOrder = executionOrder;
    this.status = status;
    this.bot = bot;
    this.items = items;
  }
}
