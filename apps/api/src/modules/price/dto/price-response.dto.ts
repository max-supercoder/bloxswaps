import { Expose } from 'class-transformer';
import Decimal from 'decimal.js';
import { DecimalTransform } from 'src/common/decorators/decimalTransform.decorator';

export class PriceResponseDto {
  @Expose()
  @DecimalTransform()
  sellPrice?: Decimal;
  @Expose()
  @DecimalTransform()
  marketPrice?: Decimal;
  @Expose()
  @DecimalTransform()
  buyPrice?: Decimal;
}
