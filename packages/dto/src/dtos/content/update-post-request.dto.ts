import type { Author, Post, Tag } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
} from "class-validator";

/** Locale-independent post fields. Translations are updated on their own route. */
export class UpdatePostRequestDto implements Partial<Post> {
  /**
   * The post's complete byline in order, not an addition — the service replaces the list, so
   * omitting an author removes them and reordering the ids reorders the byline (the first is the
   * lead author). Omitting the field entirely leaves the byline alone; `[]` is rejected, because
   * a post with no author would render a byline-less card.
   */
  @Expose()
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  authorIds?: Author["id"][];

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
