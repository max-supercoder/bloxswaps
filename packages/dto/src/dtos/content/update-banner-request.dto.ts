import type { Banner, Post } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import {
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from "class-validator";

export class UpdateBannerRequestDto implements Partial<Banner> {
  @Expose()
  // `@IsOptional()` also skips `null`, which would then reach Prisma where this column is
  // required. Validate whenever the field is present, so an explicit null is rejected.
  @ValidateIf((_, value) => value !== undefined)
  @IsNotEmpty()
  @IsString()
  @MaxLength(80)
  anchorText?: Banner["anchorText"];

  @Expose()
  @ValidateIf((_, value) => value !== undefined)
  @IsNotEmpty()
  @IsString()
  @MaxLength(2048)
  linkUrl?: Banner["linkUrl"];

  /** Null clears the background image; omitting the field leaves it as it is. */
  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  imageUrl?: Banner["imageUrl"];

  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  heading?: Banner["heading"];

  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  body?: Banner["body"];

  /**
   * The banner's whole post list, not an addition — the service `set`s it, so a post left out is
   * unassigned. Omitting the field leaves the assignments alone.
   */
  @Expose()
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  postIds?: Post["id"][];
}
