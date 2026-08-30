"use server";

import type { Tag } from "@cms/generated/client";
import { ActivityAction, ActivitySubject } from "@cms/generated/client";
import { recordActivity } from "@cms/lib/admin/activity";
import { createTag, deleteTag, updateTag } from "@cms/lib/admin/tags";
import { getSession } from "@cms/lib/auth/session";
import { revalidatePath } from "next/cache";

/// Server actions are public endpoints — the session check belongs here, not only in the layout.
async function requireSession() {
  const session = await getSession();
  if (!session) throw new Error("Not signed in");

  return session;
}

export async function createTagAction(name: Tag["name"], slug: Tag["slug"]) {
  const session = await requireSession();
  const tag = await createTag(name, slug);
  await recordActivity(session, {
    action: ActivityAction.CREATED,
    subject: ActivitySubject.TAG,
    subjectId: tag.id,
    label: tag.name,
  });

  revalidatePath("/tags");
}

export async function updateTagAction(
  tagId: Tag["id"],
  name: Tag["name"],
  slug: Tag["slug"],
) {
  const session = await requireSession();
  const tag = await updateTag(tagId, name, slug);
  await recordActivity(session, {
    action: ActivityAction.EDITED,
    subject: ActivitySubject.TAG,
    subjectId: tag.id,
    label: tag.name,
  });

  revalidatePath("/tags");
}

export async function deleteTagAction(tagId: Tag["id"]) {
  const session = await requireSession();
  const tag = await deleteTag(tagId);
  // The name is recorded here because the row it came from no longer exists to be read later.
  await recordActivity(session, {
    action: ActivityAction.DELETED,
    subject: ActivitySubject.TAG,
    subjectId: tag.id,
    label: tag.name,
  });

  revalidatePath("/tags");
}
