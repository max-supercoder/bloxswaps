import { Role, User } from '@bloxswaps/database';
import { Decimal } from '@bloxswaps/database/generated/client/runtime/library';
import { Expose, Transform } from 'class-transformer';

@Expose()
export class UserResponseDto implements Partial<User> {
  @Expose()
  id: User['id'];
  @Expose()
  robloxUsername: User['robloxUsername'];
  @Expose()
  @Transform(({ value }) => new Decimal(value).toString())
  siteBalance: User['siteBalance'];
  @Expose()
  robloxDisplayName: User['robloxDisplayName'];
  @Expose()
  robloxUserId: User['robloxUserId'];
  @Expose()
  roles: Role[];

  constructor(partial: Partial<UserResponseDto>) {
    console.log(partial);
    Object.assign(this, partial);
  }
}
