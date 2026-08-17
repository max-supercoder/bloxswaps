import type { Post, PostTranslation } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import { PostAuthorResponseDto } from "./post-author-response.dto";
import { PostCategoryResponseDto } from "./post-category-response.dto";

/** Blog index / category / carousel card. No body — cards don't render one. */
export class PublicPostListItemResponseDto {
  @Expose()
  id: Post["id"];

  @Expose()
  locale: PostTranslation["locale"];

  @Expose()
  slug: PostTranslation["slug"];

  @Expose()
  title: PostTranslation["title"];

  @Expose()
  excerpt: PostTranslation["excerpt"];

  @Expose()
  featuredImageUrl: Post["featuredImageUrl"];

  @Expose()
  featuredImageAlt: Post["featuredImageAlt"];

  @Expose()
  isFeatured: Post["isFeatured"];

  @Expose()
  publishedAt: Post["publishedAt"];

  @Expose()
  @Type(() => PostAuthorResponseDto)
  authors: PostAuthorResponseDto[];

  @Expose()
  @Type(() => PostCategoryResponseDto)
  category: PostCategoryResponseDto;
}
