import { Decimal } from '@bloxswaps/database/generated/client/runtime/library';
import { DecimalTransform } from '../../decorators/decimal-transform.decorator';
import { Type } from 'class-transformer';

export class AffiliateStatsResponseDto {
  totalTrades: number;

  @Type(() => String)
  @DecimalTransform()
  totalProfit: Decimal;

  @Type(() => String)
  @DecimalTransform()
  totalUnclaimedProfit: Decimal;
}
