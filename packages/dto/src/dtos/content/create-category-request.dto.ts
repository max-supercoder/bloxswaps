import { SLUG_PATTERN } from "@bloxswaps/common";
import type { Category } from "@bloxswaps/database";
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
}
