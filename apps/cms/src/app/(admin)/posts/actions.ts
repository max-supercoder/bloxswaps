"use server";

import { DRAFT_TITLE } from "@cms/constants/content";
import { ActivityAction, ActivitySubject } from "@cms/generated/client";
import { recordActivity } from "@cms/lib/admin/activity";
import { createDraft } from "@cms/lib/admin/posts";
import { getSession } from "@cms/lib/auth/session";
import type { Route } from "next";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

/// Server actions are public endpoints — the session check belongs here, not only in the layout.
export async function createDraftAction() {
  const session = await getSession();
  if (!session) throw new Error("Not signed in");

  const post = await createDraft();
  await recordActivity(session, {
    action: ActivityAction.CREATED,
    subject: ActivitySubject.POST,
    subjectId: post.id,
    label: DRAFT_TITLE,
  });

  revalidatePath("/posts");
  redirect(`/posts/${post.id}` as Route);
}
