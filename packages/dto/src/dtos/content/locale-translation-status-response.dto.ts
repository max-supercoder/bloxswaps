import type { PostTranslation } from "@bloxswaps/database";
import { Expose } from "class-transformer";

/**
 * One row of the editor's locale switcher — mirrors the LocaleStatus shape the
 * retired Contentful sidebar app used, so the UI carries over unchanged.
 */
export class LocaleTranslationStatusResponseDto {
  @Expose()
  locale: PostTranslation["locale"];

  @Expose()
  exists: boolean;

  /** True for the English source, which is authored rather than translated. */
  @Expose()
  isSource: boolean;

  /** False when DeepL has no target language for this locale. */
  @Expose()
  isTranslatable: boolean;

  @Expose()
  slug: PostTranslation["slug"] | null;

  @Expose()
  status: PostTranslation["status"] | null;

  @Expose()
  isMachineTranslated: boolean;
}
