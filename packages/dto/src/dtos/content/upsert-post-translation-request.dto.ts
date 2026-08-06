import { locales, SLUG_PATTERN } from "@bloxswaps/common";
import type { PostTranslation, Prisma } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import {
  IsIn,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from "class-validator";
import {
  EXCERPT_MAX_LENGTH,
  META_DESCRIPTION_MAX_LENGTH,
  META_TITLE_MAX_LENGTH,
} from "./constants";

// Not `implements Partial<PostTranslation>`: `body` is a write, and Prisma's
// input type for a Json column excludes null, unlike the read type this DTO's
// sibling response class uses. Every other field is still model-derived.
export class UpsertPostTranslationRequestDto {
  @Expose()
  @IsNotEmpty()
  @IsIn([...locales])
  locale: PostTranslation["locale"];

  @Expose()
  @IsNotEmpty()
  @IsString()
  @Matches(SLUG_PATTERN)
  slug: PostTranslation["slug"];

  @Expose()
  @IsNotEmpty()
  @IsString()
  @MaxLength(300)
  title: PostTranslation["title"];

  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(EXCERPT_MAX_LENGTH)
  excerpt?: PostTranslation["excerpt"];

  /** Tiptap document JSON — shape is validated by the editor, not here. */
  @Expose()
  @IsNotEmpty()
  @IsObject()
  body: Prisma.InputJsonValue;

  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(META_TITLE_MAX_LENGTH)
  metaTitle?: PostTranslation["metaTitle"];

  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(META_DESCRIPTION_MAX_LENGTH)
  metaDescription?: PostTranslation["metaDescription"];
}
