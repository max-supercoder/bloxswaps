import { User, Role } from '@bloxswaps/database';
import { Expose } from 'class-transformer';

@Expose()
export class UserResponseDto implements Partial<User> {
  @Expose()
  id: string;
  @Expose()
  robloxUsername: string;
  @Expose()
  robloxDisplayName: string;
  @Expose()
  robloxUserId: string;
  @Expose()
  roles: Role[];

  constructor(partial: Partial<UserResponseDto>) {
    Object.assign(this, partial);
  }
}
