"use server";

import type { Page, PageTranslation } from "@cms/generated/client";
import {
  ActivityAction,
  ActivitySubject,
  ContentStatus,
} from "@cms/generated/client";
import { recordActivity } from "@cms/lib/admin/activity";
import { type ActionResult, actionFailure } from "@cms/lib/admin/errors";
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
): Promise<ActionResult> {
  const session = await requireSession();
  let page: Awaited<ReturnType<typeof savePageTranslation>>;
  try {
    page = await savePageTranslation(path, locale, input);
  } catch (caught) {
    return actionFailure(caught);
  }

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
): Promise<ActionResult> {
  const session = await requireSession();
  let page: Awaited<ReturnType<typeof setPageStatus>>;
  try {
    page = await setPageStatus(pageId, status);
  } catch (caught) {
    return actionFailure(caught);
  }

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
