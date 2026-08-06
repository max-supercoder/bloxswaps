import type { PostTranslation } from "@bloxswaps/database";
import { Expose } from "class-transformer";

/**
 * Per-locale coverage row for the blog list and the editor's locale switcher.
 * Deliberately omits `body` so listing 21 locales doesn't ship 21 documents.
 */
export class PostTranslationSummaryResponseDto
  implements Partial<PostTranslation>
{
  @Expose()
  locale: PostTranslation["locale"];

  @Expose()
  slug: PostTranslation["slug"];

  @Expose()
  title: PostTranslation["title"];

  @Expose()
  status: PostTranslation["status"];

  @Expose()
  isMachineTranslated: PostTranslation["isMachineTranslated"];

  @Expose()
  updatedAt: PostTranslation["updatedAt"];
}
