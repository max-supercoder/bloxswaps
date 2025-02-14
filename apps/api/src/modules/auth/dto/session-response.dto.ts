import { Expose, Type } from 'class-transformer';
import { UserResponseDto } from 'src/modules/user/dto/user-response.dto';
import type { Request } from 'express';

export class SessionResponseDto implements Partial<Request['session']> {
  @Expose()
  @Type(() => UserResponseDto)
  user: UserResponseDto;
  @Expose()
  expires: Date;

  constructor(partial: Partial<SessionResponseDto>) {
    Object.assign(this, partial);
  }
}
