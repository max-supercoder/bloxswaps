import type { ActivityLog } from "@cms/generated/client";
import type { CmsSession } from "@cms/lib/auth/session";
import { prisma } from "@cms/lib/db";

/**
 * Records one thing a person did.
 *
 * Called from the server actions rather than from the query helpers below them: the action layer is
 * where a signed-in person exists, and it is the layer that knows what the click meant, since
 * `updateStatus` cannot tell publishing from unpublishing on its own.
 *
 * Every field is denormalised, which is what the model is for. Identity lives at the access proxy
 * rather than in a table this database can join, and the subject may be deleted later, so an entry
 * keeps the actor and the label as they read at the time.
 *
 * A failed write must never fail the edit it describes. The content is already committed, and a
 * missing line in the feed is a far smaller loss than a save that appears to have failed.
 */
export async function recordActivity(
  session: CmsSession,
  entry: {
    action: ActivityLog["action"];
    subject: ActivityLog["subject"];
    subjectId?: ActivityLog["subjectId"];
    /// How the subject read at the time — a post title, a page path, an author's name.
    label: ActivityLog["label"];
    /// Only for work that landed on one copy, so the feed can name the language.
    locale?: ActivityLog["locale"];
  },
) {
  try {
    await prisma.activityLog.create({
      data: {
        actorId: session.userId,
        actorName: session.name,
        action: entry.action,
        subject: entry.subject,
        subjectId: entry.subjectId ?? null,
        label: entry.label,
        locale: entry.locale ?? null,
      },
    });
  } catch (error) {
    console.error(`Failed to record activity: ${(error as Error).message}`);
  }
}
