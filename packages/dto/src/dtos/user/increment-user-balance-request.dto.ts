import { IsDefined, IsNumber } from 'class-validator';
import { RobloxUsernameRequestDto } from './roblox-username-request.dto';

export class IncrementUserBalanceRequestDto extends RobloxUsernameRequestDto {
  @IsDefined()
  @IsNumber()
  siteBalanceIncrement: number;
}
