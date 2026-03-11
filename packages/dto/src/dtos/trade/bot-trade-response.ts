import type { BotTradeStatus } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import { BotResponseDto } from "../bot/bot-response.dto";
import { TradeItemResponseDto } from "./trade-item-response.dto";

export class BotTradeResponseDto {
  @Expose()
  id: number;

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
}
