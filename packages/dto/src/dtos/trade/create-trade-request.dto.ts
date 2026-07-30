import { Expose, Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  ValidateNested,
} from "class-validator";
import { TradeItemRequestDto } from "./trade-item-request.dto";

@Expose()
export class CreateTradeRequestDto {
  @Expose()
  @IsArray()
  @ArrayMinSize(1, { message: "At least one item is required in a trade" })
  @ArrayMaxSize(20, { message: "A maximum of 20 items can be traded at once" })
  @ValidateNested({ each: true })
  @Type(() => TradeItemRequestDto)
  items: TradeItemRequestDto[];
}
