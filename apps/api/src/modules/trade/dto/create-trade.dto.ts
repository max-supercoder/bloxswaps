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
  @Expose()
  @Type(() => TradeItemDto)
  @MaxLength(4, {
    each: true,
    message: 'Can only give a maximum of 4 items to trade',
  })
  giveItems: TradeItemDto[];
  @Expose()
  @Type(() => TradeItemDto)
  @MaxLength(4, {
    each: true,
    message: 'Can only give a maximum of 4 items to trade',
  })
  receiveItems: TradeItemDto[];
}
