import { Expose } from 'class-transformer';
import Decimal from 'decimal.js';
import { DecimalTransform } from '../../decorators/decimal-transform.decorator';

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

  @Expose()
  demand: number;
}
