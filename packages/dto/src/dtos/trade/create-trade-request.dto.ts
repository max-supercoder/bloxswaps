import { Expose } from "class-transformer";
import { ArrayMaxSize, ArrayMinSize, IsArray } from "class-validator";
import type { TradeItemRequestDto } from "./trade-item-request.dto";

@Expose()
export class CreateTradeRequestDto {
  @Expose()
  @IsArray()
  @ArrayMinSize(1, { message: "At least one item is required in a trade" })
  @ArrayMaxSize(8, { message: "A maximum of 8 items can be traded at once" })
  items: TradeItemRequestDto[];
}
