import type { Author } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import { AuthorSocialLinkDto } from "./author-social-link.dto";

// Not `implements Partial<Author>`: Prisma types the Json columns as JsonValue, but the CMS is
// the only writer, so the response states the shape it actually stores instead of making every
// caller narrow it.
export class AuthorResponseDto {
  @Expose()
  id: Author["id"];

  @Expose()
  slug: Author["slug"];

  @Expose()
  name: Author["name"];

  @Expose()
  title: Author["title"];

  /** Tiptap document, or null when the author has no bio yet. */
  @Expose()
  bio: object | null;

  @Expose()
  avatarUrl: Author["avatarUrl"];

  @Expose()
  @Type(() => AuthorSocialLinkDto)
  socialLinks: AuthorSocialLinkDto[];
}
