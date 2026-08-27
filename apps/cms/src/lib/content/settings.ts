import { prisma } from "@cms/lib/db";

/// The CMS's own settings, split out of the table it used to share with BloxSwaps' `price.spread`.
/// Values are stored as strings; a missing row means nobody has touched the toggle yet.
export const CONTENT_SETTING_DEFAULTS = {
  "content.autoPublishScheduled": true,
  "content.requireMetaDescription": true,
  "content.faqSchema": true,
} as const;

export type ContentSettingKey = keyof typeof CONTENT_SETTING_DEFAULTS;

export async function getContentSetting(key: ContentSettingKey) {
  const setting = await prisma.setting.findUnique({ where: { key } });
  if (!setting) return CONTENT_SETTING_DEFAULTS[key];

  return setting.value === "true";
}
