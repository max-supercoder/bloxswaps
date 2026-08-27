"use server";

import type { Category, CategoryTranslation } from "@cms/generated/client";
import { ActivityAction, ActivitySubject } from "@cms/generated/client";
import { recordActivity } from "@cms/lib/admin/activity";
import {
  type CategoryInput,
  type CategoryTranslationInput,
  type CreateCategoryInput,
  createCategory,
  deleteCategory,
  saveCategoryTranslation,
  updateCategory,
} from "@cms/lib/admin/categories";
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

/// The screen lists a category by its English name and falls back to the locale-agnostic one, so
/// the feed names it the same way. The queries scope `translations` to English.
const sourceName = (category: {
  name: Category["name"];
  translations: CategoryTranslation[];
}) => category.translations[0]?.name ?? category.name;

export async function updateCategoryAction(
  categoryId: Category["id"],
  input: CategoryInput,
) {
  const session = await requireSession();
  const category = await updateCategory(categoryId, input);
  await recordActivity(session, {
    action: ActivityAction.EDITED,
    subject: ActivitySubject.CATEGORY,
    subjectId: category.id,
    label: sourceName(category),
  });

  revalidatePath("/categories");
}

export async function saveCategoryTranslationAction(
  categoryId: Category["id"],
  locale: CategoryTranslation["locale"],
  input: CategoryTranslationInput,
) {
  const session = await requireSession();
  await saveCategoryTranslation(categoryId, locale, input);
  // No locale on the entry, unlike a post's. One Save sends both halves of this screen through
  // two actions, and the feed keeps whichever of the pair says the most — so an entry reading
  // "the English copy" would win and then misdescribe a save that only changed the slug.
  await recordActivity(session, {
    action: ActivityAction.EDITED,
    subject: ActivitySubject.CATEGORY,
    subjectId: categoryId,
    label: input.name,
  });

  revalidatePath("/categories");
}

export async function createCategoryAction(input: CreateCategoryInput) {
  const session = await requireSession();
  const category = await createCategory(input);
  await recordActivity(session, {
    action: ActivityAction.CREATED,
    subject: ActivitySubject.CATEGORY,
    subjectId: category.id,
    // The form writes the same text to both, so the category has no other name yet.
    label: category.name,
  });

  revalidatePath("/categories");
}

export async function deleteCategoryAction(
  categoryId: Category["id"],
  reassignTo?: Category["id"],
) {
  const session = await requireSession();
  const deleted = await deleteCategory(categoryId, reassignTo);
  await recordActivity(session, {
    action: ActivityAction.DELETED,
    subject: ActivitySubject.CATEGORY,
    subjectId: categoryId,
    label: sourceName(deleted),
  });

  revalidatePath("/categories");
}
