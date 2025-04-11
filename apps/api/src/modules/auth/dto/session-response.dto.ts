import { UserResponseDto } from '@api/src/modules/user/dto/user-response.dto';
import { Expose, Type } from 'class-transformer';
import { Cookie } from 'express-session';

export class SessionResponseDto {
  @Expose()
  @Type(() => UserResponseDto)
  user: UserResponseDto;
  @Expose()
  expires: Cookie['expires'];

  constructor(partial: Partial<SessionResponseDto>) {
    Object.assign(this, partial);

    // Ensure user is properly instantiated as UserResponseDto
    if (partial?.user && !(partial.user instanceof UserResponseDto)) {
      this.user = new UserResponseDto(partial.user);
    }
  }
}
