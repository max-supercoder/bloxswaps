import { Expose } from 'class-transformer';
import Decimal from 'decimal.js';
import { DecimalTransform } from '../../decorators/decimal-transform.decorator';

export class AffiliateStatsResponseDto {
  @Expose()
  totalTrades: number;

  @Expose()
  @DecimalTransform()
  totalProfit: Decimal;

  @Expose()
  @DecimalTransform()
  totalUnclaimedProfit: Decimal;
}
