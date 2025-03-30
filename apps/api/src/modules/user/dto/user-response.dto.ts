import { User, Role } from '@bloxswaps/database';
import { Expose } from 'class-transformer';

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

  constructor(partial: Partial<UserResponseDto>) {
    Object.assign(this, partial);
  }
}
