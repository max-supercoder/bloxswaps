import type { Price } from "@bloxswaps/database";
import { IsInt, IsNotEmpty, IsPositive, IsString } from "class-validator";
import { DecimalTransform } from "../../decorators/decimal-transform.decorator";
import { MinDecimal } from "../../decorators/min-decimal.decorator";

export class CreatePriceRequestDto implements Partial<Price> {
  @IsString()
  @IsNotEmpty()
  itemDetailsId: Price["itemDetailsId"];

  @IsNotEmpty()
  @DecimalTransform()
  @MinDecimal(1)
  marketPrice: Price["marketPrice"];

  @IsNotEmpty()
  @DecimalTransform()
  @MinDecimal(1)
  buyPrice: Price["buyPrice"];

  @IsNotEmpty()
  @DecimalTransform()
  @MinDecimal(2)
  sellPrice: Price["sellPrice"];

  @IsInt()
  @IsPositive()
  demand: Price["demand"];
}
