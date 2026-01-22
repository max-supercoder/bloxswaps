import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { RobloxUsernameRequestDto } from './roblox-username-request.dto';

export class BanUserRequestDto extends RobloxUsernameRequestDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  reason?: string;
}
