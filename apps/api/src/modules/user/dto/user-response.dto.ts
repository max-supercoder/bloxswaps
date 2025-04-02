import { Role, User } from '@bloxswaps/database';
import { Expose, Transform } from 'class-transformer';

@Expose()
export class UserResponseDto implements Partial<User> {
  @Expose()
  id: User['id'];
  @Expose()
  robloxUsername: User['robloxUsername'];
  @Expose()
  @Transform(({ value }) => value?.toNumber())
  siteBalance: User['siteBalance'];
  @Expose()
  robloxDisplayName: User['robloxDisplayName'];
  @Expose()
  robloxUserId: User['robloxUserId'];
  @Expose()
  roles: Role[];


  constructor(partial: Partial<UserResponseDto>) {
    Object.assign(this, partial);
  }
}
