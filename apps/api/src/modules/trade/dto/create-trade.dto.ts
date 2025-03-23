import { Expose, Type } from 'class-transformer';
import { IsInt, IsPositive, MaxLength } from 'class-validator';

export class TradeItemDto {
  @Expose()
  id: string;
  @Expose()
  @IsInt({
    message: 'Quantity of item must be an integer',
  })
  @IsPositive({
    message: 'Quantity of item must be positive',
  })
  quantity: number;
}

export class CreateTradeDto {
  //The items the user gives us
  @Expose()
  @Type(() => TradeItemDto)
  @MaxLength(4, {
    each: true,
    message: 'Can only give a maximum of 4 items to trade',
  })
  giveItems: TradeItemDto[];

  // The items the user receives
  @Expose()
  @Type(() => TradeItemDto)
  @MaxLength(4, {
    each: true,
    message: 'Can only give a maximum of 4 items to trade',
  })
  receiveItems: TradeItemDto[];
}
