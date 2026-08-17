import type { Author, Post } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  ValidateNested,
} from "class-validator";
import { UpsertPostTranslationRequestDto } from "./upsert-post-translation-request.dto";

export class CreatePostRequestDto implements Partial<Post> {
  /** The byline, in order — the first id is the lead author. At least one writer is required. */
  @Expose()
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  authorIds: Author["id"][];

  @Expose()
  @IsNotEmpty()
  @IsString()
  categoryId: Post["categoryId"];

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

  /** The English source translation. Other locales are added afterwards. */
  @Expose()
  @IsNotEmpty()
  @ValidateNested()
  @Type(() => UpsertPostTranslationRequestDto)
  translation: UpsertPostTranslationRequestDto;
}
