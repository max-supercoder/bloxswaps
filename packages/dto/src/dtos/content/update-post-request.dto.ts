import type { Post, Tag } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import {
  IsArray,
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

  /**
   * The post's complete tag list, not an addition — the service `set`s it, so omitting a tag
   * removes it and sending `[]` clears them all. Omitting the field entirely leaves tags alone.
   */
  @Expose()
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tagIds?: Tag["id"][];
}
