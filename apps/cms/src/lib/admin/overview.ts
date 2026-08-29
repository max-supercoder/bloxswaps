import { DAY_MS, defaultLocale } from "@bloxswaps/common";
import { POSTS_THIS_WEEK_DAYS } from "@cms/constants/content";
import type { Page } from "@cms/generated/client";
import { ContentStatus } from "@cms/generated/client";
import { summarisePosts } from "@cms/lib/admin/posts";
import { getContentSetting } from "@cms/lib/content/settings";
import { prisma } from "@cms/lib/db";

/**
 * The counts behind the dashboard's cards, one per content area the sidebar lists. Post counts come
 * from `summarisePosts` rather than being counted again here, so the dashboard and the Blog list
 * can never disagree about how many drafts there are.
 */
export async function getOverview() {
  const since = new Date(Date.now() - POSTS_THIS_WEEK_DAYS * DAY_MS);

  const [
    autoPublishScheduled,
    posts,
    postsThisWeek,
    pagesByStatus,
    faqs,
    categoryCount,
    categoriesWithLivePosts,
    categoriesWithMeta,
    authorCount,
    authorsWithPosts,
  ] = await Promise.all([
    // Whether a scheduled post needs a person at all is the setting, not the date.
    getContentSetting("content.autoPublishScheduled"),
    summarisePosts(),
    prisma.post.count({ where: { createdAt: { gte: since } } }),
    prisma.page.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.faq.count(),
    prisma.category.count(),
    prisma.post.groupBy({
      by: ["categoryId"],
      where: { status: ContentStatus.PUBLISHED },
    }),
    // Both fields, in the source locale: a category with only one of them still shows a gap to
    // whoever writes the search snippet.
    prisma.categoryTranslation.count({
      where: {
        locale: defaultLocale,
        metaTitle: { not: null },
        metaDescription: { not: null },
      },
    }),
    prisma.author.count(),
    prisma.postAuthor.groupBy({ by: ["authorId"] }),
  ]);

  const pageStatus = Object.fromEntries(
    pagesByStatus.map((row) => [row.status, row._count._all]),
  ) as Partial<Record<Page["status"], number>>;
  const pagesTotal = pagesByStatus.reduce(
    (sum, row) => sum + row._count._all,
    0,
  );
  const pagesPublished = pageStatus[ContentStatus.PUBLISHED] ?? 0;

  return {
    autoPublishScheduled,
    posts,
    postsThisWeek,
    pages: {
      total: pagesTotal,
      published: pagesPublished,
      drafts: pagesTotal - pagesPublished,
      faqs,
    },
    categories: {
      total: categoryCount,
      withLivePosts: categoriesWithLivePosts.length,
      missingMeta: categoryCount - categoriesWithMeta,
    },
    authors: {
      total: authorCount,
      withPosts: authorsWithPosts.length,
      unused: authorCount - authorsWithPosts.length,
    },
  };
}
