import type { Price } from "@bloxswaps/database";
import { IsInt, IsNotEmpty, IsPositive, IsString } from "class-validator";
import { DecimalTransform } from "../../decorators/decimal-transform.decorator";

export class CreatePriceRequestDto implements Partial<Price> {
  @IsString()
  @IsNotEmpty()
  itemDetailsId: Price["itemDetailsId"];

  @IsNotEmpty()
  @DecimalTransform()
  marketPrice: Price["marketPrice"];

  @IsNotEmpty()
  @DecimalTransform()
  buyPrice: Price["buyPrice"];

  @IsNotEmpty()
  @DecimalTransform()
  sellPrice: Price["sellPrice"];

  @IsInt()
  @IsPositive()
  demand: Price["demand"];
}
