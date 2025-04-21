import { Expose, Type } from 'class-transformer';
import { BotResponseDto } from '../bot/bot-response.dto';
import { TradeResponseDto } from './trade-response.dto';

export class TradeBotResponseDto {
  @Expose()
  @Type(() => TradeResponseDto)
  trade: TradeResponseDto;

  @Expose()
  @Type(() => BotResponseDto)
  bot: BotResponseDto;

  constructor(trade: TradeResponseDto, bot: BotResponseDto) {
    this.trade = trade;
    this.bot = bot;
  }
}
