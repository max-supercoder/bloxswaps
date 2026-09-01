"use server";

import type { Page, PageTranslation } from "@cms/generated/client";
import {
  ActivityAction,
  ActivitySubject,
  ContentStatus,
} from "@cms/generated/client";
import { recordActivity } from "@cms/lib/admin/activity";
import {
  type PageTranslationInput,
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
