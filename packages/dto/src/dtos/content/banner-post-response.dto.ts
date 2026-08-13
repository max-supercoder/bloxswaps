import type { Post, PostTranslation } from "@bloxswaps/database";
import { Expose, Transform } from "class-transformer";

/**
 * A post as the banner admin lists it: enough to recognise which article a banner runs in.
 * The title comes from the source translation, because a post has no title of its own.
 */
export class BannerPostResponseDto implements Partial<Post> {
  @Expose()
  id: Post["id"];

  @Expose()
  @Transform(({ obj }) => obj.translations?.[0]?.title ?? "Untitled", {
    toClassOnly: true,
  })
  title: PostTranslation["title"];

  @Expose()
  @Transform(({ obj }) => obj.translations?.[0]?.slug ?? "", {
    toClassOnly: true,
  })
  slug: PostTranslation["slug"];
}
