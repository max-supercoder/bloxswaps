import { Expose, Type } from "class-transformer";
import { TradeResponseDto } from "./trade-response.dto";

export class TradeBotResponseDto {
  @Expose()
  @Type(() => TradeResponseDto)
  trade: TradeResponseDto;

  constructor(trade: TradeResponseDto) {
    this.trade = trade;
  }
}
