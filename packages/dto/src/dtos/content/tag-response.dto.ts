import type { Tag } from "@bloxswaps/database";
import { Expose, Transform } from "class-transformer";

export class TagResponseDto implements Partial<Tag> {
  @Expose()
  id: Tag["id"];

  @Expose()
  slug: Tag["slug"];

  @Expose()
  name: Tag["name"];

  /**
   * How many posts carry the tag. Same `toClassOnly` reasoning as `CategoryResponseDto.postCount`:
   * the interceptor runs classToPlain after plainToClass, and on that second pass `obj` is this
   * instance, which has no `_count` — an unguarded transform would report zero for every tag.
   */
  @Expose()
  @Transform(({ obj }) => obj._count?.posts ?? 0, { toClassOnly: true })
  postCount: number;
}
