import type { PostTranslation } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";

export class FailedTranslationResponseDto {
  @Expose()
  locale: PostTranslation["locale"];

  @Expose()
  reason: string;
}

export class TranslatePostResultResponseDto {
  @Expose()
  translated: PostTranslation["locale"][];

  /** Already approved by a human, or DeepL has no target for the locale. */
  @Expose()
  skipped: PostTranslation["locale"][];

  @Expose()
  @Type(() => FailedTranslationResponseDto)
  failed: FailedTranslationResponseDto[];
}
