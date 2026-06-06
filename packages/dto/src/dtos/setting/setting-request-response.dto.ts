import { Expose } from "class-transformer";
import { IsBoolean, IsOptional } from "class-validator";

export class SettingRequestResponseDto {
  @IsOptional()
  @IsBoolean()
  @Expose()
  "trade.active": boolean;

  @IsOptional()
  @IsBoolean()
  @Expose()
  "inventory.requestsEnabled": boolean;
}
