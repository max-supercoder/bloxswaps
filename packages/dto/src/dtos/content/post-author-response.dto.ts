import type { Author } from "@bloxswaps/database";
import { Expose } from "class-transformer";

/** Byline subset of Author projected onto a post — never the full profile. */
export class PostAuthorResponseDto implements Partial<Author> {
  @Expose()
  id: Author["id"];

  @Expose()
  slug: Author["slug"];

  @Expose()
  name: Author["name"];

  @Expose()
  title: Author["title"];

  @Expose()
  avatarUrl: Author["avatarUrl"];
}
