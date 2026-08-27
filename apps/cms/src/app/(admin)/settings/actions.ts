"use server";

import { CONTENT_SETTING_NAMES } from "@cms/constants/content";
import { ActivityAction, ActivitySubject } from "@cms/generated/client";
import { recordActivity } from "@cms/lib/admin/activity";
import { setContentSetting } from "@cms/lib/admin/settings";
import { getSession } from "@cms/lib/auth/session";
import { revalidateAll } from "@cms/lib/content/revalidate";
import type { ContentSettingKey } from "@cms/lib/content/settings";
import { revalidatePath } from "next/cache";

/// Server actions are public endpoints — the session check belongs here, not only in the layout
/// that renders the switch.
export async function updateContentSettingAction(
  key: ContentSettingKey,
  value: boolean,
) {
  const session = await getSession();
  if (!session) throw new Error("Not signed in");

  await setContentSetting(key, value);
  // A toggle only means something with its direction, so the action carries it and the label is
  // just the setting's name.
  await recordActivity(session, {
    action: value ? ActivityAction.ENABLED : ActivityAction.DISABLED,
    subject: ActivitySubject.SETTING,
    subjectId: key,
    label: CONTENT_SETTING_NAMES[key],
  });

  // The FAQ toggle changes what `/content/pages` serves, so every page already in the web app's
  // cache is now holding the wrong answer. The other settings only gate actions inside the CMS.
  if (key === "content.faqSchema") await revalidateAll();

  revalidatePath("/settings");
}
