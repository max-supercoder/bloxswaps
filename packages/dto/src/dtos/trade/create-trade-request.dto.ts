import { Expose, Type } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsDefined,
  ValidateIf,
  ValidateNested,
} from "class-validator";
import { TradeItemRequestDto } from "./trade-item-request.dto";

@Expose()
export class CreateTradeDto {
  @ValidateIf((o) => !o.giveItems?.length && !o.receiveItems?.length)
  @IsDefined({ message: "At least one item is required in a trade" })
  protected readonly hasOneItem?: undefined;

  //The items the user gives us
  @Expose()
  @IsDefined()
  @IsArray()
  @Type(() => TradeItemRequestDto)
  @ArrayMaxSize(4, {
    message: "A maximum of 4 items can be given in a trade",
  })
  @ValidateNested({ each: true })
  giveItems: TradeItemRequestDto[];

  // The items the user receives
  @Expose()
  @IsDefined()
  @IsArray()
  @Type(() => TradeItemRequestDto)
  @ArrayMaxSize(4, {
    message: "A maximum of 4 items can be received in a trade",
  })
  @ValidateNested({ each: true })
  receiveItems: TradeItemRequestDto[];
}
