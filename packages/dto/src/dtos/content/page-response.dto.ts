import type { Page } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import { FaqResponseDto } from "./faq-response.dto";
import { PageTranslationResponseDto } from "./page-translation-response.dto";

export class PageResponseDto implements Partial<Page> {
  @Expose()
  id: Page["id"];

  @Expose()
  path: Page["path"];

  @Expose()
  status: Page["status"];

  @Expose()
  publishedAt: Page["publishedAt"];

  @Expose()
  updatedAt: Page["updatedAt"];

  @Expose()
  @Type(() => PageTranslationResponseDto)
  translations: PageTranslationResponseDto[];

  @Expose()
  @Type(() => FaqResponseDto)
  faqs: FaqResponseDto[];
}
