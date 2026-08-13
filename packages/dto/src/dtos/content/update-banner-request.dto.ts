import type { Banner, Post } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import {
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from "class-validator";

export class UpdateBannerRequestDto implements Partial<Banner> {
  @Expose()
  @IsOptional()
  @IsNotEmpty()
  @IsString()
  @MaxLength(80)
  anchorText?: Banner["anchorText"];

  @Expose()
  @IsOptional()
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
