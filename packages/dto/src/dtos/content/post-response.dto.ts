import type { Post } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import { PostAuthorResponseDto } from "./post-author-response.dto";
import { PostCategoryResponseDto } from "./post-category-response.dto";
import { PostTagResponseDto } from "./post-tag-response.dto";
import { PostTranslationResponseDto } from "./post-translation-response.dto";

/** Admin detail view — one requested locale's full translation plus coverage. */
export class PostResponseDto implements Partial<Post> {
  @Expose()
  id: Post["id"];

  @Expose()
  status: Post["status"];

  @Expose()
  publishedAt: Post["publishedAt"];

  @Expose()
  scheduledFor: Post["scheduledFor"];

  @Expose()
  isFeatured: Post["isFeatured"];

  @Expose()
  featuredImageUrl: Post["featuredImageUrl"];

  @Expose()
  featuredImageAlt: Post["featuredImageAlt"];

  @Expose()
  updatedAt: Post["updatedAt"];

  @Expose()
  @Type(() => PostAuthorResponseDto)
  authors: PostAuthorResponseDto[];

  @Expose()
  @Type(() => PostCategoryResponseDto)
  category: PostCategoryResponseDto;

  @Expose()
  @Type(() => PostTagResponseDto)
  tags: PostTagResponseDto[];

  @Expose()
  @Type(() => PostTranslationResponseDto)
  translations: PostTranslationResponseDto[];
}
