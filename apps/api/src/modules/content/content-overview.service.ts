import { DAY_MS } from "@bloxswaps/common";
import { ContentStatus, TranslationStatus } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import { Injectable } from "@nestjs/common";
import { ACTIVITY_FEED_LIMIT, POSTS_THIS_WEEK_DAYS } from "./content.constants";

// The snapshot column holds the PostTranslation row as it was before the write, so the title in
// the feed is the one the editor saw — not whatever it has since been renamed to.
interface RevisionSnapshot {
  title?: unknown;
}

@Injectable()
export class ContentOverviewService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview() {
    const since = new Date(Date.now() - POSTS_THIS_WEEK_DAYS * DAY_MS);

    const [
      totalPosts,
      publishedPosts,
      draftPosts,
      inReviewPosts,
      scheduledPosts,
      postsThisWeek,
      totalPages,
      totalCategories,
      localeGroups,
      revisions,
    ] = await this.prisma.$transaction([
      this.prisma.post.count(),
      this.prisma.post.count({ where: { status: ContentStatus.PUBLISHED } }),
      this.prisma.post.count({ where: { status: ContentStatus.DRAFT } }),
      this.prisma.post.count({ where: { status: ContentStatus.IN_REVIEW } }),
      this.prisma.post.count({ where: { status: ContentStatus.SCHEDULED } }),
      this.prisma.post.count({ where: { createdAt: { gte: since } } }),
      this.prisma.page.count(),
      this.prisma.category.count(),
      this.prisma.postTranslation.groupBy({
        by: ["locale"],
        where: { status: TranslationStatus.APPROVED },
        orderBy: { locale: "asc" },
      }),
      this.prisma.postRevision.findMany({
        orderBy: { createdAt: "desc" },
        take: ACTIVITY_FEED_LIMIT,
        include: { createdBy: true },
      }),
    ]);

    return {
      totalPosts,
      publishedPosts,
      draftPosts,
      inReviewPosts,
      scheduledPosts,
      postsThisWeek,
      totalPages,
      totalCategories,
      translatedLocales: localeGroups.map((group) => group.locale),
      recentActivity: revisions.map((revision) => ({
        id: revision.id,
        postId: revision.postId,
        locale: revision.locale,
        title:
          typeof (revision.snapshot as RevisionSnapshot)?.title === "string"
            ? ((revision.snapshot as RevisionSnapshot).title as string)
            : "Untitled",
        actor: revision.createdBy?.robloxUsername ?? null,
        createdAt: revision.createdAt,
      })),
    };
  }
}
