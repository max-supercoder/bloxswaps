import type { Post } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import {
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
  @Expose()
  @IsNotEmpty()
  @IsString()
  authorId: Post["authorId"];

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
