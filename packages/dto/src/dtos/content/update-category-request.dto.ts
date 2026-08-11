import { SLUG_PATTERN } from "@bloxswaps/common";
import type { Category } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import {
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
} from "class-validator";

export class UpdateCategoryRequestDto implements Partial<Category> {
  @Expose()
  @IsOptional()
  @IsString()
  @Matches(SLUG_PATTERN)
  slug?: Category["slug"];

  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  game?: Category["game"];

  @Expose()
  @IsOptional()
  @IsUrl()
  featuredImageUrl?: Category["featuredImageUrl"];

  @Expose()
  @IsOptional()
  @IsUrl()
  iconUrl?: Category["iconUrl"];
}
