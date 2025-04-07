import { Expose } from 'class-transformer';
import Decimal from 'decimal.js';
import { DecimalTransform } from 'src/common/decorators/decimal-transform.decorator';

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
