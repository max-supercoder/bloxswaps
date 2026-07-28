import type { ItemStockSnapshot, Price } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import { DecimalTransform } from "../../decorators/decimal-transform.decorator";

export class StockHistoryPointResponseDto
  implements
    Pick<
      ItemStockSnapshot,
      | "capturedAt"
      | "appAvailableQuantity"
      | "userAvailableQuantity"
      | "heldQuantity"
      | "stockLimit"
      | "inProgressAppQuantity"
      | "inProgressUserQuantity"
    >,
    Pick<Price, "marketPrice" | "buyPrice" | "sellPrice">
{
  @Expose()
  capturedAt: ItemStockSnapshot["capturedAt"];

  @Expose()
  appAvailableQuantity: ItemStockSnapshot["appAvailableQuantity"];

  @Expose()
  userAvailableQuantity: ItemStockSnapshot["userAvailableQuantity"];

  @Expose()
  heldQuantity: ItemStockSnapshot["heldQuantity"];

  @Expose()
  stockLimit: ItemStockSnapshot["stockLimit"];

  @Expose()
  inProgressAppQuantity: ItemStockSnapshot["inProgressAppQuantity"];

  @Expose()
  inProgressUserQuantity: ItemStockSnapshot["inProgressUserQuantity"];

  @Expose()
  @DecimalTransform()
  marketPrice: Price["marketPrice"];

  @Expose()
  @DecimalTransform()
  buyPrice: Price["buyPrice"];

  @Expose()
  @DecimalTransform()
  sellPrice: Price["sellPrice"];
}
