"use server";

import type {
  Faq,
  FaqTranslation,
  Page,
  PageTranslation,
} from "@cms/generated/client";
import {
  createFaq,
  deleteFaq,
  type FaqTranslationInput,
  type PageTranslationInput,
  reorderFaqs,
  saveFaq,
  savePageTranslation,
  setPageStatus,
} from "@cms/lib/admin/pages";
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

export async function savePageTranslationAction(
  path: Page["path"],
  locale: PageTranslation["locale"],
  input: PageTranslationInput,
) {
  await requireSession();
  await savePageTranslation(path, locale, input);

  revalidatePath("/pages");
}

export async function setPageStatusAction(
  pageId: Page["id"],
  status: Page["status"],
) {
  await requireSession();
  await setPageStatus(pageId, status);

  revalidatePath("/pages");
}

export async function createFaqAction(pageId: Page["id"]) {
  await requireSession();
  await createFaq(pageId);

  revalidatePath("/pages");
}

export async function saveFaqAction(
  faqId: Faq["id"],
  locale: FaqTranslation["locale"],
  input: FaqTranslationInput,
) {
  await requireSession();
  await saveFaq(faqId, locale, input);

  revalidatePath("/pages");
}

export async function deleteFaqAction(faqId: Faq["id"]) {
  await requireSession();
  await deleteFaq(faqId);

  revalidatePath("/pages");
}

export async function reorderFaqsAction(
  pageId: Page["id"],
  faqIds: Faq["id"][],
) {
  await requireSession();
  await reorderFaqs(pageId, faqIds);

  revalidatePath("/pages");
}
