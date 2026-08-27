"use server";

import type { Author } from "@cms/generated/client";
import { ActivityAction, ActivitySubject } from "@cms/generated/client";
import { recordActivity } from "@cms/lib/admin/activity";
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
  const session = await requireSession();
  const author = await createAuthor(slug, input);
  await recordActivity(session, {
    action: ActivityAction.CREATED,
    subject: ActivitySubject.AUTHOR,
    subjectId: author.id,
    label: author.name,
  });

  revalidatePath("/authors");
}

export async function updateAuthorAction(
  authorId: Author["id"],
  slug: Author["slug"],
  input: AuthorInput,
) {
  const session = await requireSession();
  const author = await updateAuthor(authorId, slug, input);
  await recordActivity(session, {
    action: ActivityAction.EDITED,
    subject: ActivitySubject.AUTHOR,
    subjectId: author.id,
    label: author.name,
  });

  revalidatePath("/authors");
}

export async function deleteAuthorAction(authorId: Author["id"]) {
  const session = await requireSession();
  const deleted = await deleteAuthor(authorId);
  await recordActivity(session, {
    action: ActivityAction.DELETED,
    subject: ActivitySubject.AUTHOR,
    subjectId: authorId,
    label: deleted.name,
  });

  revalidatePath("/authors");
}
