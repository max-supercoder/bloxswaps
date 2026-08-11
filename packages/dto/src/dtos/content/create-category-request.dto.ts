import { SLUG_PATTERN } from "@bloxswaps/common";
import type { Category, CategoryTranslation } from "@bloxswaps/database";
import { Expose } from "class-transformer";
import { IsNotEmpty, IsString, Matches, MaxLength } from "class-validator";

export class CreateCategoryRequestDto implements Partial<Category> {
  @Expose()
  @IsNotEmpty()
  @IsString()
  @Matches(SLUG_PATTERN)
  slug: Category["slug"];

  @Expose()
  @IsNotEmpty()
  @IsString()
  @MaxLength(120)
  game: Category["game"];

  /** Creates the source-locale translation: a category with no name has nothing to render. */
  @Expose()
  @IsNotEmpty()
  @IsString()
  @MaxLength(120)
  name: CategoryTranslation["name"];
}
