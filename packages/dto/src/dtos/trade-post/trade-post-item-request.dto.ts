import {
  type ItemDetails,
  type TradePostItem,
  TradePostItemRole,
} from "@bloxswaps/database";
import { Expose } from "class-transformer";
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsPositive,
  IsString,
} from "class-validator";

export class TradePostItemRequestDto implements Partial<TradePostItem> {
  @Expose()
  @IsString()
  @IsNotEmpty()
  itemDetailsId: ItemDetails["id"];

  @Expose()
  @IsNotEmpty()
  @IsInt({
    message: "Quantity of item must be an integer",
  })
  @IsPositive({
    message: "Quantity of item must be positive",
  })
  quantity: TradePostItem["quantity"];

  @Expose()
  @IsNotEmpty()
  @IsEnum(TradePostItemRole)
  tradeRole: TradePostItem["tradeRole"];
}
