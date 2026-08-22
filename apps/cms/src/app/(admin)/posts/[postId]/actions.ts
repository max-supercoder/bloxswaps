"use server";

import { revalidatePath } from "next/cache";
import type { Post, PostTranslation } from "../../../../../generated/client";
import { type UpdatePostInput, updatePost } from "../../../../lib/admin/posts";
import { updateStatus } from "../../../../lib/admin/status";
import {
  saveTranslation,
  type TranslationInput,
} from "../../../../lib/admin/translations";
import { getSession } from "../../../../lib/auth/session";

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
) {
  await requireSession();
  await updateStatus(postId, status);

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
