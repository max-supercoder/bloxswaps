import { BotResponseDto } from '../bot/bot-response.dto';
import { TradeDto } from './trade.dto';
import { Expose, Type } from 'class-transformer';

export class TradeResponseDto {
  @Expose()
  @Type(() => TradeDto)
  trade: TradeDto;

  @Expose()
  @Type(() => BotResponseDto)
  bot: BotResponseDto;

  constructor(trade: TradeDto, bot: BotResponseDto) {
    // Create instances of the nested DTOs
    this.trade = trade;
    this.bot = bot;
  }
}
