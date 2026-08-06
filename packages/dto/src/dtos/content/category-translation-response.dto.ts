import type { CategoryTranslation } from "@bloxswaps/database";
import { Expose } from "class-transformer";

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

  @Expose()
  status: CategoryTranslation["status"];

  @Expose()
  isMachineTranslated: CategoryTranslation["isMachineTranslated"];
}
