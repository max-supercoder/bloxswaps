import type { Price } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import { DecimalTransform } from "../../decorators/decimal-transform.decorator";

export class PriceHistoryPointDto {
  @Expose()
  timestamp: Price["createdAt"];

  @Expose()
  @DecimalTransform()
  marketPrice: Price["marketPrice"];

  @Expose()
  @DecimalTransform()
  buyPrice: Price["buyPrice"];

  @Expose()
  @DecimalTransform()
  sellPrice: Price["sellPrice"];

  @Expose()
  demand: Price["demand"];
}
