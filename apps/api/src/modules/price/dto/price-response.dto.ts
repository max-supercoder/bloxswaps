import { DecimalTransform } from '@api/src/common/decorators/decimal-transform.decorator';
import { Expose } from 'class-transformer';
import Decimal from 'decimal.js';

export class PriceResponseDto {
  @Expose()
  @DecimalTransform()
  sellPrice: Decimal;
  @Expose()
  @DecimalTransform()
  marketPrice: Decimal;
  @Expose()
  @DecimalTransform()
  buyPrice: Decimal;
}
