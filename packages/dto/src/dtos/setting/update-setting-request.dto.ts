import { IsBoolean, IsOptional } from 'class-validator';

export class UpdateSettingRequestDto {
  @IsOptional()
  @IsBoolean()
  'trade.active': boolean;
}
