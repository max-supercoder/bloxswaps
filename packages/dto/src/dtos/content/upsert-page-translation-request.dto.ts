import { locales } from "@bloxswaps/common";
import type { PageTranslation, Prisma } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import {
  IsIn,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from "class-validator";
import {
  META_DESCRIPTION_MAX_LENGTH,
  META_TITLE_MAX_LENGTH,
} from "./constants";

// See UpsertPostTranslationRequestDto — `body` uses Prisma's Json input type.
export class UpsertPageTranslationRequestDto {
  @Expose()
  @IsNotEmpty()
  @IsIn([...locales])
  locale: PageTranslation["locale"];

  /** Tiptap document, or omitted when the page only overrides meta. */
  @Expose()
  @IsOptional()
  @IsObject()
  body?: Prisma.InputJsonValue;

  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(META_TITLE_MAX_LENGTH)
  metaTitle?: PageTranslation["metaTitle"];

  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(META_DESCRIPTION_MAX_LENGTH)
  metaDescription?: PageTranslation["metaDescription"];
}
