import { Expose } from 'class-transformer';
import { DecimalTransform } from '../../decorators/decimal-transform.decorator';
import { Decimal } from '@bloxswaps/database/generated/client/runtime/library';

export class AffiliateProgressResponseDto {
  @Expose()
  @DecimalTransform()
  totalTradeValue: Decimal;
}
