import { locales } from "@bloxswaps/common";
import type { CategoryTranslation } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
} from "class-validator";

export class TranslateCategoryRequestDto {
  /**
   * Target locales. Omit to translate into every DeepL-supported locale.
   * Locales with no DeepL target are skipped, not rejected.
   */
  @Expose()
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @IsIn([...locales], { each: true })
  targetLocales?: CategoryTranslation["locale"][];

  /** Overwrite locales already APPROVED by a human. Off by default. */
  @Expose()
  @IsOptional()
  @IsBoolean()
  overwriteApproved?: boolean;
}
