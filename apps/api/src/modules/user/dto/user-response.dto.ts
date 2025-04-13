import { DecimalTransform } from '@api/src/common/decorators/decimal-transform.decorator';
import { Role, User } from '@bloxswaps/database';
import { Expose } from 'class-transformer';

@Expose()
export class UserResponseDto implements Partial<User> {
  @Expose()
  id: User['id'];
  @Expose()
  robloxUsername: User['robloxUsername'];
  @Expose()
  @DecimalTransform()
  siteBalance: User['siteBalance'];
  @Expose()
  robloxDisplayName: User['robloxDisplayName'];
  @Expose()
  robloxUserId: User['robloxUserId'];
  @Expose()
  roles: Role[];

  constructor(partial: Partial<UserResponseDto>) {
    if (!partial) return;

    Object.assign(this, {
      ...partial,
      siteBalance: partial.siteBalance,
      roles: partial.roles ?? [],
    });
  }
}
