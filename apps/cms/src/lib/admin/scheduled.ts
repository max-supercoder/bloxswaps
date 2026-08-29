import {
  ActivityAction,
  ActivitySubject,
  ContentStatus,
} from "@cms/generated/client";
import { recordActivity } from "@cms/lib/admin/activity";
import { sourceTitle } from "@cms/lib/admin/posts";
import { updateStatus } from "@cms/lib/admin/status";
import { getContentSetting } from "@cms/lib/content/settings";
import { prisma } from "@cms/lib/db";

/**
 * Publishes the posts whose scheduled time has passed. It goes through `updateStatus` rather than
 * writing the status itself, so a scheduled post reaches readers by exactly the path a hand
 * publish takes — the same guards, the same cache purge. The only difference is who asked.
 */
export async function publishDuePosts() {
  if (!(await getContentSetting("content.autoPublishScheduled"))) return;

  const due = await prisma.post.findMany({
    where: {
      status: ContentStatus.SCHEDULED,
      scheduledFor: { lte: new Date() },
    },
    select: { id: true },
  });

  for (const { id } of due) {
    try {
      const post = await updateStatus(id, ContentStatus.PUBLISHED);
      await recordActivity(null, {
        action: ActivityAction.PUBLISHED,
        subject: ActivitySubject.POST,
        subjectId: id,
        label: sourceTitle(post),
      });
    } catch (error) {
      // One post failing its own publish guards — no meta description, say — must not leave the
      // rest of the batch scheduled. It stays SCHEDULED and is tried again on the next tick, which
      // is the right outcome: the post needs a person, and the date has already passed.
      console.error(
        `Scheduled publish failed for post ${id}: ${(error as Error).message}`,
      );
    }
  }
}
