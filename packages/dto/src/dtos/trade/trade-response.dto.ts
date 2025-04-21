import { Expose, Type } from 'class-transformer';
import { BotResponseDto } from '../bot/bot-response.dto';
import { TradeDto } from './trade.dto';

export class TradeResponseDto {
  @Expose()
  @Type(() => TradeDto)
  trade: TradeDto;

  @Expose()
  @Type(() => BotResponseDto)
  bot: BotResponseDto;

  constructor(trade: TradeDto, bot: BotResponseDto) {
    this.trade = trade;
    this.bot = bot;
  }
}
