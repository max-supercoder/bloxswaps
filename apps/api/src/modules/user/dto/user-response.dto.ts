import { User } from '@prisma/client';
import { Expose } from 'class-transformer';
import { Role } from '@prisma/client';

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
