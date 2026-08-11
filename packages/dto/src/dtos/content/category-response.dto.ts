import type { Category } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import { CategoryTranslationResponseDto } from "./category-translation-response.dto";

export class CategoryResponseDto implements Partial<Category> {
  @Expose()
  id: Category["id"];

  @Expose()
  slug: Category["slug"];

  @Expose()
  game: Category["game"];

  @Expose()
  featuredImageUrl: Category["featuredImageUrl"];

  @Expose()
  iconUrl: Category["iconUrl"];

  @Expose()
  @Type(() => CategoryTranslationResponseDto)
  translations: CategoryTranslationResponseDto[];
}
