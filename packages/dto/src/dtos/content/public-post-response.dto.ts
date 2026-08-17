import type { Post, PostTranslation } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import { PostAuthorResponseDto } from "./post-author-response.dto";
import { PostBannerResponseDto } from "./post-banner-response.dto";
import { PostCategoryResponseDto } from "./post-category-response.dto";
import { PostTagResponseDto } from "./post-tag-response.dto";

/** One other locale this post is published in. Slugs differ per locale, so hreflang needs both. */
export class PublicPostAlternateResponseDto {
  @Expose()
  locale: PostTranslation["locale"];

  @Expose()
  slug: PostTranslation["slug"];
}

/**
 * A published post flattened to one locale for the public site. Carries no
 * status, revision, reviewer or machine-translation fields — those are
 * editorial state and must never reach an anonymous reader.
 */
export class PublicPostResponseDto {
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
  body: PostTranslation["body"];

  @Expose()
  metaTitle: PostTranslation["metaTitle"];

  @Expose()
  metaDescription: PostTranslation["metaDescription"];

  @Expose()
  featuredImageUrl: Post["featuredImageUrl"];

  @Expose()
  featuredImageAlt: Post["featuredImageAlt"];

  @Expose()
  publishedAt: Post["publishedAt"];

  @Expose()
  @Type(() => PostAuthorResponseDto)
  authors: PostAuthorResponseDto[];

  @Expose()
  @Type(() => PostCategoryResponseDto)
  category: PostCategoryResponseDto;

  @Expose()
  @Type(() => PostTagResponseDto)
  tags: PostTagResponseDto[];

  /** CTA cards assigned to this post. Rendered server-side, so crawlers see them. */
  @Expose()
  @Type(() => PostBannerResponseDto)
  banners: PostBannerResponseDto[];

  /** Every locale this post is published in, including this one — drives hreflang tags. */
  @Expose()
  @Type(() => PublicPostAlternateResponseDto)
  alternates: PublicPostAlternateResponseDto[];
}
