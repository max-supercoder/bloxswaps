import { locales } from "@bloxswaps/common";
import type { PostTranslation } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
} from "class-validator";

export class TranslatePostRequestDto {
  /**
   * Target locales. Omit to translate into every DeepL-supported locale.
   * Locales with no DeepL target are skipped, not rejected.
   */
  @Expose()
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsIn([...locales], { each: true })
  targetLocales?: PostTranslation["locale"][];

  /** Overwrite locales already APPROVED by a human. Off by default. */
  @Expose()
  @IsOptional()
  @IsBoolean()
  overwriteApproved?: boolean;
}
