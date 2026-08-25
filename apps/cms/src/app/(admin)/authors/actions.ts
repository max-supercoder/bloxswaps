"use server";

import type { Author } from "@cms/generated/client";
import {
  type AuthorInput,
  createAuthor,
  deleteAuthor,
  updateAuthor,
} from "@cms/lib/admin/authors";
import { getSession } from "@cms/lib/auth/session";
import { revalidatePath } from "next/cache";

/**
 * Server actions are public endpoints — the session check belongs in each one, not only in the
 * layout that renders the form.
 */
async function requireSession() {
  const session = await getSession();
  if (!session) throw new Error("Not signed in");

  return session;
}

export async function createAuthorAction(
  slug: Author["slug"],
  input: AuthorInput,
) {
  await requireSession();
  await createAuthor(slug, input);

  revalidatePath("/authors");
}

export async function updateAuthorAction(
  authorId: Author["id"],
  slug: Author["slug"],
  input: AuthorInput,
) {
  await requireSession();
  await updateAuthor(authorId, slug, input);

  revalidatePath("/authors");
}

export async function deleteAuthorAction(authorId: Author["id"]) {
  await requireSession();
  await deleteAuthor(authorId);

  revalidatePath("/authors");
}
