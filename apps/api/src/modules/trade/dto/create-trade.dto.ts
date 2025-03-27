import { ItemDetails, TradeItem } from '@bloxswaps/database';
import { Expose, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDefined,
  IsInt,
  IsNotEmpty,
  IsPositive,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

@Expose()
export class TradeItemDto {
  @Expose()
  @IsDefined()
  @IsNotEmpty()
  id: ItemDetails['id'];
  @Expose()
  @IsDefined()
  @IsInt({
    message: 'Quantity of item must be an integer',
  })
  @IsPositive({
    message: 'Quantity of item must be positive',
  })
  quantity: number;
}

@Expose()
export class CreateTradeDto {
  @ValidateIf((o) => !o.giveItems?.length && !o.receiveItems?.length)
  @IsDefined({ message: 'At least one item is required in a trade' })
  protected readonly hasOneItem: undefined;

  //The items the user gives us
  @Expose()
  @IsArray()
  @Type(() => TradeItemDto)
  @ArrayMaxSize(4, {
    message: 'A maximum of 4 items can be given in a trade',
  })
  @ValidateNested({ each: true })
  giveItems: TradeItemDto[];

  // The items the user receives
  @Expose()
  @IsArray()
  @Type(() => TradeItemDto)
  @ArrayMaxSize(4, {
    message: 'A maximum of 4 items can be received in a trade',
  })
  @ValidateNested({ each: true })
  receiveItems: TradeItemDto[];
}
