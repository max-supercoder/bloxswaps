import { Trade, TradeItem } from '@bloxswaps/database';
import { Expose, Type } from 'class-transformer';
import { BotResponseDto } from '../bot/bot-response.dto';
export class TradeResponseTradeDto {
  @Expose()
  id: Trade['id'];

  @Expose()
  createdAt: Trade['createdAt'];

  @Expose()
  status: Trade['status'];

  @Expose()
  items: TradeItem[];
}

export class TradeResponseDto {
  @Expose()
  @Type(() => TradeResponseTradeDto)
  trade: TradeResponseTradeDto;

  @Expose()
  @Type(() => BotResponseDto)
  bot: BotResponseDto;

  constructor(trade: TradeResponseTradeDto, bot: BotResponseDto) {
    this.trade = trade;
    this.bot = bot;
  }
}
