import type { Trade } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import { DecimalTransform } from "../../decorators/decimal-transform.decorator";
import { BotTradeResponseDto } from "./bot-trade-response";
import { TradeUserResponseDto } from "./trade-user-response.dto";

export class TradeResponseDto implements Partial<Trade> {
  @Expose()
  id: Trade["id"];

  @Expose()
  userId: Trade["userId"];

  @Expose()
  status: Trade["status"];

  @Expose()
  createdAt: Trade["createdAt"];

  @Expose()
  updatedAt: Trade["updatedAt"];

  @Expose()
  cancelReason: Trade["cancelReason"];

  // Wire-only: whether the user is currently in a bot's game (Redis trade:{id}:joined) — no Prisma column.
  // Optional: only stamped on snapshots where it matters (active trade, single-trade reads).
  @Expose()
  joined?: boolean;

  @Expose()
  @DecimalTransform()
  userItemsValue: Trade["userItemsValue"];

  @Expose()
  @DecimalTransform()
  appItemsValue: Trade["appItemsValue"];

  @Expose()
  @Type(() => BotTradeResponseDto)
  botTrades: BotTradeResponseDto[];

  // Only present on admin reads, where the trade's owner isn't implied by the request
  @Expose()
  @Type(() => TradeUserResponseDto)
  user?: TradeUserResponseDto;
}
