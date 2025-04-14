import { Role, User } from '@bloxswaps/database';
import { Expose } from 'class-transformer';
import { Decimal } from 'decimal.js';

@Expose()
export class UserResponseDto implements Partial<User> {
  @Expose()
  id: User['id'];
  @Expose()
  robloxUsername: User['robloxUsername'];
  @Expose()
  robloxDisplayName: User['robloxDisplayName'];
  @Expose()
  robloxUserId: User['robloxUserId'];
  @Expose()
  roles: Role[];
}

export class UserBalanceResponseDto implements Partial<User> {
  @Expose()
  siteBalance: Decimal;
}
