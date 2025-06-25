import { Decimal } from '@bloxswaps/database/generated/client/runtime/library';
import { DecimalTransform } from '../../decorators/decimal-transform.decorator';
import { Expose } from 'class-transformer';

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
