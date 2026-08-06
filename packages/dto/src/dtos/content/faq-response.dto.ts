import type { Faq } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import { FaqTranslationResponseDto } from "./faq-translation-response.dto";

export class FaqResponseDto implements Partial<Faq> {
  @Expose()
  id: Faq["id"];

  @Expose()
  order: Faq["order"];

  @Expose()
  @Type(() => FaqTranslationResponseDto)
  translations: FaqTranslationResponseDto[];
}
