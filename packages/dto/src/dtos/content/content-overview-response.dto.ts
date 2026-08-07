import type { PostRevision, PostTranslation } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";

/**
 * One entry in the dashboard's recent-activity feed. Sourced from PostRevision, the only table
 * that records who changed content and when — so it covers edits, not publishes.
 */
export class ContentActivityResponseDto {
  @Expose()
  id: PostRevision["id"];

  @Expose()
  postId: PostRevision["postId"];

  @Expose()
  locale: PostRevision["locale"];

  /** Title of the revision's locale at the time of the edit. */
  @Expose()
  title: PostTranslation["title"];

  /** Null when the edit came from a script rather than a signed-in user. */
  @Expose()
  actor: string | null;

  @Expose()
  createdAt: PostRevision["createdAt"];
}

/** Counts behind the admin dashboard tiles. */
export class ContentOverviewResponseDto {
  @Expose()
  totalPosts: number;

  @Expose()
  publishedPosts: number;

  @Expose()
  draftPosts: number;

  @Expose()
  inReviewPosts: number;

  @Expose()
  scheduledPosts: number;

  /** Posts created in the last seven days — the "+N this week" line. */
  @Expose()
  postsThisWeek: number;

  @Expose()
  totalPages: number;

  @Expose()
  totalCategories: number;

  @Expose()
  @Type(() => ContentActivityResponseDto)
  recentActivity: ContentActivityResponseDto[];

  /** Locales with at least one approved translation, across all published posts. */
  @Expose()
  translatedLocales: PostTranslation["locale"][];
}
