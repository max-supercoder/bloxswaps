import type { Tag } from "@bloxswaps/database";
import { Expose } from "class-transformer";

/**
 * Tag subset projected onto a post. Deliberately not `TagResponseDto`: that one carries
 * `postCount`, which a post's own query never fetches and would report as zero.
 */
export class PostTagResponseDto implements Partial<Tag> {
  @Expose()
  id: Tag["id"];

  @Expose()
  slug: Tag["slug"];

  @Expose()
  name: Tag["name"];
}
