import type { PostTranslation } from "@bloxswaps/database";
import { Expose } from "class-transformer";

export class PostTranslationResponseDto implements Partial<PostTranslation> {
  @Expose()
  id: PostTranslation["id"];

  @Expose()
  locale: PostTranslation["locale"];

  @Expose()
  slug: PostTranslation["slug"];

  @Expose()
  title: PostTranslation["title"];

  @Expose()
  excerpt: PostTranslation["excerpt"];

  @Expose()
  body: PostTranslation["body"];

  @Expose()
  metaTitle: PostTranslation["metaTitle"];

  @Expose()
  metaDescription: PostTranslation["metaDescription"];

  @Expose()
  status: PostTranslation["status"];

  @Expose()
  isMachineTranslated: PostTranslation["isMachineTranslated"];

  @Expose()
  reviewedAt: PostTranslation["reviewedAt"];

  @Expose()
  updatedAt: PostTranslation["updatedAt"];
}
