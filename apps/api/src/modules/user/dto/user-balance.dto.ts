import { DecimalTransform } from '@api/src/common/decorators/decimal-transform.decorator';
import { Expose } from 'class-transformer';
import Decimal from 'decimal.js';

@Expose()
export class UserBalanceDto {
  @DecimalTransform()
  siteBalance: Decimal;

  constructor(balance: Decimal) {
    Object.assign(this, { balance });
  }
}
