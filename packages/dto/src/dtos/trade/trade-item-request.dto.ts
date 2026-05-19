import { type ItemDetails, TradeRole } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import { IsEnum, IsInt, IsNotEmpty, IsPositive } from "class-validator";

export class TradeItemRequestDto {
  @Expose()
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
  quantity: number;

  @Expose()
  @IsNotEmpty()
  @IsEnum(TradeRole)
  tradeRole: TradeRole;
}
