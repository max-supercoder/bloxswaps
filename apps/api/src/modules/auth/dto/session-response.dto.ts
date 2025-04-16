import { Expose, Type } from 'class-transformer';
import { UserResponseDto } from '../../../../../../packages/dto/src/user/user-response.dto';
import type { Request } from 'express';
import { SessionData } from 'express-session';

export class SessionResponseDto implements Partial<Request['session']> {
  @Expose()
  @Type(() => UserResponseDto)
  user: UserResponseDto;
  @Expose()
  expires: SessionData['expires'];

  constructor(partial: Partial<SessionResponseDto>) {
    Object.assign(this, partial);
  }
}
