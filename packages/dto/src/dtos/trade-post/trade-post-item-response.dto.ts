import type { TradePostItem } from "@bloxswaps/database";
import { Expose } from "class-transformer";

export class TradePostItemResponseDto implements Partial<TradePostItem> {
  @Expose()
  itemDetailsId: TradePostItem["itemDetailsId"];

  @Expose()
  quantity: TradePostItem["quantity"];

  @Expose()
  tradeRole: TradePostItem["tradeRole"];
}
