import type { Price } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import { DecimalTransform } from "../../decorators/decimal-transform.decorator";

export class PriceResponseDto {
  @Expose()
  @DecimalTransform()
  sellPrice: Price["sellPrice"];

  @Expose()
  @DecimalTransform()
  marketPrice: Price["marketPrice"];

  @Expose()
  @DecimalTransform()
  buyPrice: Price["buyPrice"];

  @Expose()
  demand: Price["demand"];
}
