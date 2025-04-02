import { Expose, Type } from 'class-transformer';
import type { Request } from 'express';
import { SessionData } from 'express-session';
import { UserResponseDto } from 'src/modules/user/dto/user-response.dto';

export class SessionResponseDto implements Partial<Request['session']> {
  @Expose()
  @Type(() => UserResponseDto)
  user: UserResponseDto;
  @Expose()
  expires: SessionData['expires'];

  constructor(partial: Partial<SessionResponseDto>) {
    Object.assign(this, partial);
    
    // Ensure user is properly instantiated as UserResponseDto
    if (partial?.user && !(partial.user instanceof UserResponseDto)) {
      this.user = new UserResponseDto(partial.user);
    }
  }
}
