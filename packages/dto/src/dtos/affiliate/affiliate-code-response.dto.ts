import { AffiliateCode } from '@bloxswaps/database';
import { Expose } from 'class-transformer';

export class AffiliateCodeResponseDto implements Partial<AffiliateCode> {
  @Expose()
  code: AffiliateCode['code'];

  @Expose()
  ownerUserId: AffiliateCode['ownerUserId'];
}
