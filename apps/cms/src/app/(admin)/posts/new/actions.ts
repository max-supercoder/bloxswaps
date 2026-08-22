"use server";

import type { Route } from "next";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type CreatePostInput, createPost } from "../../../../lib/admin/posts";
import { getSession } from "../../../../lib/auth/session";

/// Server actions are public endpoints — the session check belongs here, not only in the layout.
export async function createPostAction(input: CreatePostInput) {
  const session = await getSession();
  if (!session) throw new Error("Not signed in");

  const post = await createPost(input);

  revalidatePath("/posts");
  redirect(`/posts/${post.id}` as Route);
}
