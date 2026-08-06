import type { PageTranslation } from "@bloxswaps/database";
import { Expose } from "class-transformer";

export class PageTranslationResponseDto implements Partial<PageTranslation> {
  @Expose()
  locale: PageTranslation["locale"];

  @Expose()
  body: PageTranslation["body"];

  @Expose()
  metaTitle: PageTranslation["metaTitle"];

  @Expose()
  metaDescription: PageTranslation["metaDescription"];

  @Expose()
  status: PageTranslation["status"];

  @Expose()
  isMachineTranslated: PageTranslation["isMachineTranslated"];
}
