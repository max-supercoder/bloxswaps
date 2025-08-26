import { User } from '@bloxswaps/database';
import { Expose } from 'class-transformer';
import { IsDefined, IsNotEmpty, IsNumber, IsString } from 'class-validator';

export class IncrementUserBalanceRequestDto {
  @Expose()
  @IsDefined()
  @IsString()
  @IsNotEmpty()
  robloxUsername: User['robloxUsername'];

  @Expose()
  @IsDefined()
  @IsNumber()
  siteBalanceIncrement: number;
}
