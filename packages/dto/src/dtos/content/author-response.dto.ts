import type { Author } from "@bloxswaps/database";
import { Expose } from "class-transformer";

export class AuthorResponseDto implements Partial<Author> {
  @Expose()
  id: Author["id"];

  @Expose()
  slug: Author["slug"];

  @Expose()
  name: Author["name"];

  @Expose()
  title: Author["title"];

  @Expose()
  bio: Author["bio"];

  @Expose()
  avatarUrl: Author["avatarUrl"];
}
