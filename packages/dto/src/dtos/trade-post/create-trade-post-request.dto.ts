import { Expose, Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  ValidateNested,
} from "class-validator";
import { TradePostItemRequestDto } from "./trade-post-item-request.dto";

export class CreateTradePostRequestDto {
  @Expose()
  @IsArray()
  @ArrayMinSize(2, {
    message: "A trade post needs at least one item on each side",
  })
  @ArrayMaxSize(8, { message: "A maximum of 8 items can be traded at once" })
  @ValidateNested({ each: true })
  @Type(() => TradePostItemRequestDto)
  items: TradePostItemRequestDto[];
}
