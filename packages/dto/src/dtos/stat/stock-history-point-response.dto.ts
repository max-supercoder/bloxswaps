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
      | "inventoryQuantity"
      | "inventoryQuantityOnline"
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
  inventoryQuantity: ItemStockSnapshot["inventoryQuantity"];

  // Stock stranded on offline bots is inventoryQuantity - this, which tells a real
  // stockout apart from a bot being down
  @Expose()
  inventoryQuantityOnline: ItemStockSnapshot["inventoryQuantityOnline"];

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
