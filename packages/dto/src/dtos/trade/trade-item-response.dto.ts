import type { Price, TradeItem } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import { PriceResponseDto } from "../price/price-response.dto";

export class TradeItemResponseDto {
  @Expose()
  id: TradeItem["id"];

  @Expose()
  quantity: TradeItem["quantity"];

  // This will be mapped against the fetched items on FE
  @Expose()
  itemDetailsId: TradeItem["itemDetailsId"];

  @Expose()
  tradeRole: TradeItem["tradeRole"];

  @Expose()
  @Type(() => PriceResponseDto)
  price: Price;
}
