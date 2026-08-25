"use server";

import type { Category, CategoryTranslation } from "@cms/generated/client";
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

export async function updateCategoryAction(
  categoryId: Category["id"],
  input: CategoryInput,
) {
  await requireSession();
  await updateCategory(categoryId, input);

  revalidatePath("/categories");
}

export async function saveCategoryTranslationAction(
  categoryId: Category["id"],
  locale: CategoryTranslation["locale"],
  input: CategoryTranslationInput,
) {
  await requireSession();
  await saveCategoryTranslation(categoryId, locale, input);

  revalidatePath("/categories");
}

export async function createCategoryAction(input: CreateCategoryInput) {
  await requireSession();
  await createCategory(input);

  revalidatePath("/categories");
}

export async function deleteCategoryAction(
  categoryId: Category["id"],
  reassignTo?: Category["id"],
) {
  await requireSession();
  await deleteCategory(categoryId, reassignTo);

  revalidatePath("/categories");
}
