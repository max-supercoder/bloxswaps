import type { TradePost } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import { TradePostItemResponseDto } from "./trade-post-item-response.dto";
import { TradePostUserResponseDto } from "./trade-post-user-response.dto";

export class TradePostResponseDto implements Partial<TradePost> {
  @Expose()
  id: TradePost["id"];

  @Expose()
  @Type(() => TradePostUserResponseDto)
  user: TradePostUserResponseDto;

  @Expose()
  lastRefreshedAt: TradePost["lastRefreshedAt"];

  @Expose()
  @Type(() => TradePostItemResponseDto)
  tradePostItems: TradePostItemResponseDto[];
}
