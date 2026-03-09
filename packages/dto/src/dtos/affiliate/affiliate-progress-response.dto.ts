import { Expose } from 'class-transformer';
import Decimal from 'decimal.js';
import { DecimalTransform } from '../../decorators/decimal-transform.decorator';

export class AffiliateProgressResponseDto {
  @Expose()
  @DecimalTransform()
  totalTradeValue: Decimal;
}
