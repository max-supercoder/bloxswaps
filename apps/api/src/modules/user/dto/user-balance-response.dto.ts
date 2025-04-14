import { DecimalTransform } from '@api/src/common/decorators/decimal-transform.decorator';
import { Expose } from 'class-transformer';
import Decimal from 'decimal.js';

@Expose()
export class UserBalanceResponseDto {
  @DecimalTransform()
  @Expose()
  siteBalance: Decimal;

  constructor(siteBalance: Decimal) {
    Object.assign(this, { siteBalance });
  }
}
