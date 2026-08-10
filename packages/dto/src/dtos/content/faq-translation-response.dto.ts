import type { FaqTranslation } from "@bloxswaps/database";
import { Expose } from "class-transformer";

// Not `implements Partial<FaqTranslation>`: Prisma types `answer` as JsonValue, but the CMS is
// the only writer and always stores a Tiptap document.
export class FaqTranslationResponseDto {
  @Expose()
  locale: FaqTranslation["locale"];

  @Expose()
  question: FaqTranslation["question"];

  /** Tiptap document. */
  @Expose()
  answer: object;

  @Expose()
  status: FaqTranslation["status"];

  @Expose()
  isMachineTranslated: FaqTranslation["isMachineTranslated"];
}
