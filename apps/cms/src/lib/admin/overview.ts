import { DAY_MS } from "@bloxswaps/common";
import {
  ACTIVITY_FEED_LIMIT,
  POSTS_THIS_WEEK_DAYS,
} from "@cms/constants/content";
import type { PostRevision, PostTranslation } from "@cms/generated/client";
import { TranslationStatus } from "@cms/generated/client";
import { formatDateTime } from "@cms/lib/admin/format";
import { summarisePosts } from "@cms/lib/admin/posts";
import { prisma } from "@cms/lib/db";

/// The snapshot column holds the `PostTranslation` row as it was immediately *before* the write,
/// so the title in the feed is the one the editor saw — not whatever it has since been renamed to.
interface RevisionSnapshot {
  title?: unknown;
}

export interface ActivityEntry {
  id: PostRevision["id"];
  postId: PostRevision["postId"];
  locale: PostRevision["locale"];
  title: PostTranslation["title"];
  /// Null when the edit came from the Contentful migration script rather than a signed-in editor.
  actor: PostRevision["createdByName"];
  /// Already formatted — the feed renders it, it does not reason about it.
  at: string;
}

/**
 * Everything the dashboard reads, in one round trip. Post counts come from `summarisePosts` rather
 * than being counted again here, so the dashboard and the Blog list can never disagree about how
 * many drafts there are.
 */
export async function getOverview() {
  const since = new Date(Date.now() - POSTS_THIS_WEEK_DAYS * DAY_MS);

  const [posts, postsThisWeek, pages, faqs, liveLocales, revisions] =
    await Promise.all([
      summarisePosts(),
      prisma.post.count({ where: { createdAt: { gte: since } } }),
      prisma.page.count(),
      prisma.faq.count(),
      prisma.postTranslation.groupBy({
        by: ["locale"],
        where: { status: TranslationStatus.APPROVED },
      }),
      prisma.postRevision.findMany({
        orderBy: { createdAt: "desc" },
        take: ACTIVITY_FEED_LIMIT,
      }),
    ]);

  return {
    posts,
    postsThisWeek,
    pages,
    faqs,
    /// Locales holding at least one approved translation — what a reader can actually be served.
    liveLocales: liveLocales.length,
    activity: revisions.map(
      (revision): ActivityEntry => ({
        id: revision.id,
        postId: revision.postId,
        locale: revision.locale,
        title:
          typeof (revision.snapshot as RevisionSnapshot)?.title === "string"
            ? ((revision.snapshot as RevisionSnapshot).title as string)
            : "Untitled",
        actor: revision.createdByName,
        at: formatDateTime(revision.createdAt),
      }),
    ),
  };
}
