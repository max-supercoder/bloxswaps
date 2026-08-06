import type { Category } from "@bloxswaps/database";
import { Expose } from "class-transformer";

/** Category subset projected onto a post — translations are fetched separately. */
export class PostCategoryResponseDto implements Partial<Category> {
  @Expose()
  id: Category["id"];

  @Expose()
  slug: Category["slug"];

  @Expose()
  game: Category["game"];
}
