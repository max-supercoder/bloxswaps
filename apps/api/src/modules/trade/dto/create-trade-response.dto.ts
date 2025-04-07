import { Bot, Trade } from '@bloxswaps/database';
import { Expose, Type } from 'class-transformer';

export class TradeResponseTradeDto {
  @Expose()
  id: Trade['id'];

  @Expose()
  createdAt: Trade['createdAt'];
}

export class TradeResponseBotDto {
  @Expose()
  id: Bot['id'];

  @Expose()
  linkCode: Bot['linkCode'];

  @Expose()
  name: Bot['name'];

  @Expose()
  image: Bot['image'];
}

export class TradeResponseDto {
  @Expose()
  @Type(() => TradeResponseTradeDto)
  trade: TradeResponseTradeDto;

  @Expose()
  @Type(() => TradeResponseBotDto)
  bot: TradeResponseBotDto;

  constructor(trade: TradeResponseTradeDto, bot: TradeResponseBotDto) {
    this.trade = trade;
    this.bot = bot;
  }
}
