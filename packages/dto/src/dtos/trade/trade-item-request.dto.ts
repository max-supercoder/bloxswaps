import { ItemDetails } from '@bloxswaps/database';
import { Expose } from 'class-transformer';
import {
  IsDefined,
  IsInt,
  IsNotEmpty,
  IsPositive,
} from 'class-validator/types/decorator/decorators';

export class TradeItemRequestDto {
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
