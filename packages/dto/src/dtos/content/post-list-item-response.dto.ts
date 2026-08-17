import type { Post } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import { PostAuthorResponseDto } from "./post-author-response.dto";
import { PostCategoryResponseDto } from "./post-category-response.dto";
import { PostTranslationSummaryResponseDto } from "./post-translation-summary-response.dto";

/** One row of the admin blog table. Carries locale coverage, not bodies. */
export class PostListItemResponseDto implements Partial<Post> {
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
  updatedAt: Post["updatedAt"];

  @Expose()
  @Type(() => PostAuthorResponseDto)
  authors: PostAuthorResponseDto[];

  @Expose()
  @Type(() => PostCategoryResponseDto)
  category: PostCategoryResponseDto;

  @Expose()
  @Type(() => PostTranslationSummaryResponseDto)
  translations: PostTranslationSummaryResponseDto[];
}
