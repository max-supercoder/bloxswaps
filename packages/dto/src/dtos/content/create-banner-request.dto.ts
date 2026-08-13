import type { Banner, Post } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import {
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from "class-validator";

export class CreateBannerRequestDto implements Partial<Banner> {
  /** The button label. */
  @Expose()
  @IsNotEmpty()
  @IsString()
  @MaxLength(80)
  anchorText: Banner["anchorText"];

  /**
   * Not `@IsUrl`: an internal CTA is a site path like `/trade-mm2`, which `@IsUrl` rejects. The
   * renderer runs it through `safeLinkUrl`, which is what actually decides whether it is safe.
   */
  @Expose()
  @IsNotEmpty()
  @IsString()
  @MaxLength(2048)
  linkUrl: Banner["linkUrl"];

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

  /** The posts the banner runs in. Empty means it is written but running nowhere yet. */
  @Expose()
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  postIds?: Post["id"][];
}
