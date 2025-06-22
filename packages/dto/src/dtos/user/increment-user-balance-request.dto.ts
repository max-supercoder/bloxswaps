import { Expose } from 'class-transformer';
import { User } from '@bloxswaps/database';

export class IncrementUserBalanceRequestDto {
  @Expose()
  robloxUsername: User['robloxUsername'];

  @Expose()
  siteBalanceIncrement: number;
}
