import { DecimalTransform } from '../../decorators/decimal-transform.decorator';
import { Expose } from 'class-transformer';
import Decimal from 'decimal.js';

export class UserBalanceResponseDto {
  @Expose()
  @DecimalTransform()
  siteBalance: Decimal;
}
