"use server";

import { type CreatePostInput, createPost } from "@cms/lib/admin/posts";
import { getSession } from "@cms/lib/auth/session";
import type { Route } from "next";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

/// Server actions are public endpoints — the session check belongs here, not only in the layout.
export async function createPostAction(input: CreatePostInput) {
  const session = await getSession();
  if (!session) throw new Error("Not signed in");

  const post = await createPost(input);

  revalidatePath("/posts");
  redirect(`/posts/${post.id}` as Route);
}
