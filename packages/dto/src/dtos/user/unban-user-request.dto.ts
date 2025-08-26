import { User } from '@bloxswaps/database';
import { Expose } from 'class-transformer';
import { IsDefined, IsNotEmpty, IsString, MinLength } from 'class-validator';

export class UnbanUserRequestDto {
  @Expose()
  @IsDefined()
  @IsString()
  @IsNotEmpty()
  robloxUsername: User['robloxUsername'];
}
