import { User } from '@bloxswaps/database';
import { IsNotEmpty, IsString } from 'class-validator';

export class UsernameDto {
  @IsString()
  @IsNotEmpty()
  username: User['robloxUsername'];
}
