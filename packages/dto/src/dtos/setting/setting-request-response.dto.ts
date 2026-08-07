import { Expose } from "class-transformer";
import { IsBoolean, IsNumber, IsOptional, Max, Min } from "class-validator";

export class SettingRequestResponseDto {
  @IsOptional()
  @IsBoolean()
  @Expose()
  "trade.active": boolean;

  @IsOptional()
  @IsBoolean()
  @Expose()
  "inventory.requestsEnabled": boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  @Expose()
  "price.spread": number;

  @IsOptional()
  @IsBoolean()
  @Expose()
  "content.autoPublishScheduled": boolean;

  @IsOptional()
  @IsBoolean()
  @Expose()
  "content.requireMetaDescription": boolean;

  @IsOptional()
  @IsBoolean()
  @Expose()
  "content.faqSchema": boolean;
}
