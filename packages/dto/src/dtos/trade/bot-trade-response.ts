import type { BotTrade } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import { BotResponseDto } from "../bot/bot-response.dto";
import { TradeItemResponseDto } from "./trade-item-response.dto";

export class BotTradeResponseDto {
  @Expose()
  id: BotTrade["id"];

  @Expose()
  executionOrder: BotTrade["executionOrder"];

  @Expose()
  status: BotTrade["status"];

  @Expose()
  cancelReason: BotTrade["cancelReason"];

  // Wire-only: whether the user is currently in this leg's bot lobby (Redis
  // bot_trade:{id}:joined) — no Prisma column. Stamped on active-trade reads.
  @Expose()
  joined?: boolean;

  @Expose()
  @Type(() => BotResponseDto)
  bot: BotResponseDto;

  @Expose()
  @Type(() => TradeItemResponseDto)
  items: TradeItemResponseDto[];
}
