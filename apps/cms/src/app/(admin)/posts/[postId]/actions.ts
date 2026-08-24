"use server";

import type { Post, PostTranslation } from "@cms/generated/client";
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

export async function saveTranslationAction(
  postId: Post["id"],
  locale: PostTranslation["locale"],
  input: TranslationInput,
) {
  const session = await requireSession();
  await saveTranslation(postId, locale, input, session);

  revalidatePath(`/posts/${postId}`);
}

export async function updateStatusAction(
  postId: Post["id"],
  status: Post["status"],
  scheduledFor?: string,
) {
  await requireSession();
  // The picker hands back a local datetime string; the guard wants a Date.
  await updateStatus(
    postId,
    status,
    scheduledFor ? new Date(scheduledFor) : null,
  );

  revalidatePath(`/posts/${postId}`);
  revalidatePath("/posts");
}

export async function updatePostAction(
  postId: Post["id"],
  input: UpdatePostInput,
) {
  await requireSession();
  await updatePost(postId, input);

  revalidatePath(`/posts/${postId}`);
  revalidatePath("/posts");
}

export async function deletePostAction(postId: Post["id"]) {
  await requireSession();
  await deletePost(postId);

  revalidatePath("/posts");
  redirect("/posts");
}

export async function deleteTranslationAction(
  postId: Post["id"],
  locale: PostTranslation["locale"],
) {
  await requireSession();
  await deleteTranslation(postId, locale);

  revalidatePath(`/posts/${postId}`);
  redirect(`/posts/${postId}` as Route);
}
