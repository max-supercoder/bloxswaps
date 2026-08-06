import type { FaqTranslation } from "@bloxswaps/database";
import { Expose } from "class-transformer";

export class FaqTranslationResponseDto implements Partial<FaqTranslation> {
  @Expose()
  locale: FaqTranslation["locale"];

  @Expose()
  question: FaqTranslation["question"];

  @Expose()
  answer: FaqTranslation["answer"];

  @Expose()
  status: FaqTranslation["status"];

  @Expose()
  isMachineTranslated: FaqTranslation["isMachineTranslated"];
}
