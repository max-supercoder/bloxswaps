import { Expose } from "class-transformer";
import type Decimal from "decimal.js";
import { DecimalTransform } from "../../decorators/decimal-transform.decorator";

export class UserBalanceResponseDto {
  @Expose()
  @DecimalTransform()
  siteBalance: Decimal;
}
