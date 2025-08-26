import { User } from '@bloxswaps/database';
import { Expose } from 'class-transformer';
import { IsDefined, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class BanUserRequestDto {
  @Expose()
  @IsDefined()
  @IsString()
  @IsNotEmpty()
  robloxUsername: User['robloxUsername'];

  @Expose()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  reason?: string;
}
