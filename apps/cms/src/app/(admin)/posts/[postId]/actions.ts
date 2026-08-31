"use server";

import { defaultLocale } from "@bloxswaps/common";
import type { ActivityLog, Post, PostTranslation } from "@cms/generated/client";
import {
  ActivityAction,
  ActivitySubject,
  ContentStatus,
} from "@cms/generated/client";
import { recordActivity } from "@cms/lib/admin/activity";
import { type ActionResult, actionFailure } from "@cms/lib/admin/errors";
import {
  deletePost,
  deleteTranslation,
  type UpdatePostInput,
  updatePost,
} from "@cms/lib/admin/posts";
import { updateStatus } from "@cms/lib/admin/status";
import {
  saveTranslation,
  type TranslationInput,
} from "@cms/lib/admin/translations";
import { getSession } from "@cms/lib/auth/session";
import type { Route } from "next";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

/**
 * Server actions are public endpoints — the session check belongs in each one, not only in the
 * layout that renders the form.
 */
async function requireSession() {
  const session = await getSession();
  if (!session) throw new Error("Not signed in");

  return session;
}

/// Which status a move lands on decides the word. A move to DRAFT from anywhere is an unpublish
/// in an editor's terms, since that is the only way back off the live site.
const STATUS_ACTIONS: Record<Post["status"], ActivityLog["action"]> = {
  [ContentStatus.DRAFT]: ActivityAction.UNPUBLISHED,
  [ContentStatus.IN_REVIEW]: ActivityAction.SUBMITTED,
  [ContentStatus.PUBLISHED]: ActivityAction.PUBLISHED,
  [ContentStatus.SCHEDULED]: ActivityAction.SCHEDULED,
};

/// The feed names a post by its source title, which is what the Blog list shows too.
const sourceTitle = (post: { translations: PostTranslation[] }) =>
  post.translations.find((translation) => translation.locale === defaultLocale)
    ?.title ??
  post.translations[0]?.title ??
  "Untitled";

export async function saveTranslationAction(
  postId: Post["id"],
  locale: PostTranslation["locale"],
  input: TranslationInput,
): Promise<ActionResult> {
  const session = await requireSession();
  try {
    await saveTranslation(postId, locale, input, session);
  } catch (caught) {
    return actionFailure(caught);
  }

  await recordActivity(session, {
    action: ActivityAction.EDITED,
    subject: ActivitySubject.POST,
    subjectId: postId,
    label: input.title,
    locale,
  });

  revalidatePath(`/posts/${postId}`);
}

export async function updateStatusAction(
  postId: Post["id"],
  status: Post["status"],
  scheduledFor?: string,
): Promise<ActionResult> {
  const session = await requireSession();
  // Every guard in `updateStatus` writes a sentence for the editor — a missing meta description,
  // a placeholder URL, a schedule in the past — so all of them come back rather than throw.
  let post: Awaited<ReturnType<typeof updateStatus>>;
  try {
    // The picker hands back a local datetime string; the guard wants a Date.
    post = await updateStatus(
      postId,
      status,
      scheduledFor ? new Date(scheduledFor) : null,
    );
  } catch (caught) {
    return actionFailure(caught);
  }

  await recordActivity(session, {
    action: STATUS_ACTIONS[status],
    subject: ActivitySubject.POST,
    subjectId: postId,
    label: sourceTitle(post),
  });

  revalidatePath(`/posts/${postId}`);
  revalidatePath("/posts");
}

export async function updatePostAction(
  postId: Post["id"],
  input: UpdatePostInput,
): Promise<ActionResult> {
  const session = await requireSession();
  let post: Awaited<ReturnType<typeof updatePost>>;
  try {
    post = await updatePost(postId, input);
  } catch (caught) {
    return actionFailure(caught);
  }

  await recordActivity(session, {
    action: ActivityAction.EDITED,
    subject: ActivitySubject.POST,
    subjectId: postId,
    label: sourceTitle(post),
  });

  revalidatePath(`/posts/${postId}`);
  revalidatePath("/posts");
}

/// Redirects on success, so it only ever returns to say why it could not.
export async function deletePostAction(
  postId: Post["id"],
): Promise<ActionResult> {
  const session = await requireSession();
  const deleted = await deletePost(postId);
  await recordActivity(session, {
    action: ActivityAction.DELETED,
    subject: ActivitySubject.POST,
    subjectId: postId,
    label: sourceTitle(deleted),
  });

  revalidatePath("/posts");
  redirect("/posts");
}

export async function deleteTranslationAction(
  postId: Post["id"],
  locale: PostTranslation["locale"],
) {
  const session = await requireSession();
  const deleted = await deleteTranslation(postId, locale);
  await recordActivity(session, {
    action: ActivityAction.DELETED,
    subject: ActivitySubject.POST,
    subjectId: postId,
    label: deleted.title,
    locale,
  });

  revalidatePath(`/posts/${postId}`);
  redirect(`/posts/${postId}` as Route);
}
