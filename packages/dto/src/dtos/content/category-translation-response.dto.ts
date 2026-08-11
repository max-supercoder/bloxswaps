import type { CategoryTranslation } from "@bloxswaps/database";
import { Expose } from "class-transformer";

// Serves the public category pages as well as the admin, so it carries no editorial state —
// `status` and `isMachineTranslated` say who has reviewed what and are nobody's business
// anonymously. Add them back on an admin-only DTO if the admin ever needs to show them.
export class CategoryTranslationResponseDto
  implements Partial<CategoryTranslation>
{
  @Expose()
  locale: CategoryTranslation["locale"];

  @Expose()
  name: CategoryTranslation["name"];

  @Expose()
  pageDescription: CategoryTranslation["pageDescription"];

  @Expose()
  metaTitle: CategoryTranslation["metaTitle"];

  @Expose()
  metaDescription: CategoryTranslation["metaDescription"];
}
