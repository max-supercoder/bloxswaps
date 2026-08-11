import type { Category } from "@bloxswaps/database";
import { Expose, Transform, Type } from "class-transformer";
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

  /**
   * Every category read includes `_count`, so this is the real figure and never a default.
   *
   * `toClassOnly` because the interceptor runs classToPlain after plainToClass: on that second
   * pass `obj` is this instance, which has no `_count`, and an unguarded transform would reset
   * the count to zero. Matching on a falsy `value` instead would not work either — zero posts is
   * a real answer.
   */
  @Expose()
  @Transform(({ obj }) => obj._count?.posts ?? 0, { toClassOnly: true })
  postCount: number;
}
