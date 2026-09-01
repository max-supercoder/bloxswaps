"use server";

import { defaultLocale } from "@bloxswaps/common";
import type { Faq, FaqTranslation } from "@cms/generated/client";
import { ActivityAction, ActivitySubject } from "@cms/generated/client";
import { recordActivity } from "@cms/lib/admin/activity";
import {
  createFaq,
  deleteFaq,
  type FaqOwner,
  type FaqTranslationInput,
  type FaqWithOwner,
  reorderFaqs,
  saveFaq,
} from "@cms/lib/admin/faqs";
import { getSession } from "@cms/lib/auth/session";
import { revalidatePath } from "next/cache";

/**
 * Shared by the page editor and the post editor, because a FAQ is the same row either side — only
 * the owner differs. Server actions are public endpoints, so each one checks the session itself
 * rather than trusting the layout that rendered the form.
 */
async function requireSession() {
  const session = await getSession();
  if (!session) throw new Error("Not signed in");

  return session;
}

/// The screen the list is on, so a save refreshes the editor the work was done in.
const ownerPath = ({ id, kind }: FaqOwner) =>
  kind === "page" ? "/pages" : `/posts/${id}`;

/// What the activity feed calls the thing a FAQ hangs off.
const ownerLabel = ({ page, post }: FaqWithOwner) =>
  page?.path ??
  post?.translations.find((translation) => translation.locale === defaultLocale)
    ?.title ??
  "Untitled post";

export async function createFaqAction(owner: FaqOwner) {
  const session = await requireSession();
  const faq = await createFaq(owner);
  await recordActivity(session, {
    action: ActivityAction.CREATED,
    subject: ActivitySubject.FAQ,
    subjectId: faq.id,
    // A new entry has no question yet, so what it was added to is all there is to name it by.
    label: ownerLabel(faq),
  });

  revalidatePath(ownerPath(owner));
}

export async function saveFaqAction(
  owner: FaqOwner,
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

  revalidatePath(ownerPath(owner));
}

export async function deleteFaqAction(owner: FaqOwner, faqId: Faq["id"]) {
  const session = await requireSession();
  const deleted = await deleteFaq(faqId);
  await recordActivity(session, {
    action: ActivityAction.DELETED,
    subject: ActivitySubject.FAQ,
    subjectId: faqId,
    label: deleted.translations[0]?.question ?? ownerLabel(deleted),
  });

  revalidatePath(ownerPath(owner));
}

/// Ordering is arrangement, not content. Recording it would push real edits out of the feed.
export async function reorderFaqsAction(owner: FaqOwner, faqIds: Faq["id"][]) {
  await requireSession();
  await reorderFaqs(owner, faqIds);

  revalidatePath(ownerPath(owner));
}
