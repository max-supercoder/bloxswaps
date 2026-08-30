"use server";

import type { Banner } from "@cms/generated/client";
import { ActivityAction, ActivitySubject } from "@cms/generated/client";
import { recordActivity } from "@cms/lib/admin/activity";
import {
  type BannerInput,
  createBanner,
  deleteBanner,
  searchPostsForBanner,
  updateBanner,
} from "@cms/lib/admin/banners";
import { getSession } from "@cms/lib/auth/session";
import { revalidatePath } from "next/cache";

/// Server actions are public endpoints — the session check belongs here, not only in the layout.
async function requireSession() {
  const session = await getSession();
  if (!session) throw new Error("Not signed in");

  return session;
}

export async function createBannerAction(input: BannerInput) {
  const session = await requireSession();
  const banner = await createBanner(input);
  await recordActivity(session, {
    action: ActivityAction.CREATED,
    subject: ActivitySubject.BANNER,
    subjectId: banner.id,
    label: banner.anchorText,
  });

  revalidatePath("/banners");
}

export async function updateBannerAction(
  bannerId: Banner["id"],
  input: BannerInput,
) {
  const session = await requireSession();
  const banner = await updateBanner(bannerId, input);
  await recordActivity(session, {
    action: ActivityAction.EDITED,
    subject: ActivitySubject.BANNER,
    subjectId: banner.id,
    label: banner.anchorText,
  });

  revalidatePath("/banners");
}

export async function deleteBannerAction(bannerId: Banner["id"]) {
  const session = await requireSession();
  const banner = await deleteBanner(bannerId);
  // The anchor text is recorded here because the row it came from is already gone.
  await recordActivity(session, {
    action: ActivityAction.DELETED,
    subject: ActivitySubject.BANNER,
    subjectId: banner.id,
    label: banner.anchorText,
  });

  revalidatePath("/banners");
}

/// The picker calls this as the editor types. Session-checked like the rest: it reads post titles.
export async function searchPostsAction(term: string) {
  await requireSession();

  return searchPostsForBanner(term);
}
