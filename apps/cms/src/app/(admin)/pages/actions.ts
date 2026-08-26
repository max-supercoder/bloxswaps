"use server";

import type {
  Faq,
  FaqTranslation,
  Page,
  PageTranslation,
} from "@cms/generated/client";
import {
  ActivityAction,
  ActivitySubject,
  ContentStatus,
} from "@cms/generated/client";
import { recordActivity } from "@cms/lib/admin/activity";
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
  const session = await requireSession();
  const page = await savePageTranslation(path, locale, input);
  await recordActivity(session, {
    action: ActivityAction.EDITED,
    subject: ActivitySubject.PAGE,
    subjectId: page.id,
    label: path,
    locale,
  });

  revalidatePath("/pages");
}

export async function setPageStatusAction(
  pageId: Page["id"],
  status: Page["status"],
) {
  const session = await requireSession();
  const page = await setPageStatus(pageId, status);
  await recordActivity(session, {
    // A page has no review or schedule flow, unlike a post: it is either live or it is not.
    action:
      status === ContentStatus.PUBLISHED
        ? ActivityAction.PUBLISHED
        : ActivityAction.UNPUBLISHED,
    subject: ActivitySubject.PAGE,
    subjectId: page.id,
    label: page.path,
  });

  revalidatePath("/pages");
}

export async function createFaqAction(pageId: Page["id"]) {
  const session = await requireSession();
  const faq = await createFaq(pageId);
  await recordActivity(session, {
    action: ActivityAction.CREATED,
    subject: ActivitySubject.FAQ,
    subjectId: faq.id,
    // A new entry has no question yet, so the page it was added to is all there is to name it by.
    label: faq.page.path,
  });

  revalidatePath("/pages");
}

export async function saveFaqAction(
  faqId: Faq["id"],
  locale: FaqTranslation["locale"],
  input: FaqTranslationInput,
) {
  const session = await requireSession();
  await saveFaq(faqId, locale, input);
  await recordActivity(session, {
    action: ActivityAction.EDITED,
    subject: ActivitySubject.FAQ,
    subjectId: faqId,
    label: input.question,
    locale,
  });

  revalidatePath("/pages");
}

export async function deleteFaqAction(faqId: Faq["id"]) {
  const session = await requireSession();
  const deleted = await deleteFaq(faqId);
  await recordActivity(session, {
    action: ActivityAction.DELETED,
    subject: ActivitySubject.FAQ,
    subjectId: faqId,
    label: deleted.translations[0]?.question ?? deleted.page.path,
  });

  revalidatePath("/pages");
}

/// Ordering is arrangement, not content. Recording it would push real edits out of the feed.
export async function reorderFaqsAction(
  pageId: Page["id"],
  faqIds: Faq["id"][],
) {
  await requireSession();
  await reorderFaqs(pageId, faqIds);

  revalidatePath("/pages");
}
