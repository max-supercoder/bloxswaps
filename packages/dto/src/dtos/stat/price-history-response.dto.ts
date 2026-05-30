import type { Price } from "@bloxswaps/database";
import { Expose, Transform } from "class-transformer";
import { DecimalTransform } from "../../decorators/decimal-transform.decorator";

export class PriceHistoryPointResponseDto {
  @Expose()
  @Transform(({ obj }) => obj.createdAt, { toClassOnly: true })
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
