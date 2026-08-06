import type { Post } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
} from "class-validator";

/** Locale-independent post fields. Translations are updated on their own route. */
export class UpdatePostRequestDto implements Partial<Post> {
  @Expose()
  @IsOptional()
  @IsString()
  authorId?: Post["authorId"];

  @Expose()
  @IsOptional()
  @IsString()
  categoryId?: Post["categoryId"];

  @Expose()
  @IsOptional()
  @IsBoolean()
  isFeatured?: Post["isFeatured"];

  @Expose()
  @IsOptional()
  @IsUrl()
  featuredImageUrl?: Post["featuredImageUrl"];

  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  featuredImageAlt?: Post["featuredImageAlt"];
}
