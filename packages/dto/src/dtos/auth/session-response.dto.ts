import { Expose, Type } from 'class-transformer';
import { UserResponseDto } from '../';

export class SessionResponseDto {
  @Expose()
  @Type(() => UserResponseDto)
  user: UserResponseDto;
  @Expose()
  expires: Date;

  constructor(partial: Partial<SessionResponseDto>) {
    Object.assign(this, partial);
  }
}
