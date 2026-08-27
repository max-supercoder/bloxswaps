import {
  CONTENT_SETTING_DEFAULTS,
  type ContentSettingKey,
} from "@cms/lib/content/settings";
import { prisma } from "@cms/lib/db";

const CONTENT_SETTING_KEYS = Object.keys(
  CONTENT_SETTING_DEFAULTS,
) as ContentSettingKey[];

/// Every content setting at once, for the screen that shows them together. A key with no row has
/// never been touched and reads as its default, the same answer `getContentSetting` gives.
export async function listContentSettings() {
  const rows = await prisma.setting.findMany({
    where: { key: { in: CONTENT_SETTING_KEYS } },
  });
  const stored = new Map(rows.map((row) => [row.key, row.value === "true"]));

  return Object.fromEntries(
    CONTENT_SETTING_KEYS.map((key) => [
      key,
      stored.get(key) ?? CONTENT_SETTING_DEFAULTS[key],
    ]),
  ) as Record<ContentSettingKey, boolean>;
}

export async function setContentSetting(
  key: ContentSettingKey,
  value: boolean,
) {
  // `setting` is a free-form key/value table and this key arrives from the browser, so without the
  // check the settings screen is a write to any row in it.
  if (!CONTENT_SETTING_KEYS.includes(key))
    throw new Error(`${key} is not a content setting`);

  await prisma.setting.upsert({
    where: { key },
    update: { value: String(value) },
    create: { key, value: String(value) },
  });
}
