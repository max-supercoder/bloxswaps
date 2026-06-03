import { GiveawayTaskType } from "@bloxswaps/database";

// ISO 639-1 codes for the locales the site ships translations for
export const LANGUAGE_OPTIONS = [
  { code: "en", label: "English" },
  { code: "de", label: "German" },
  { code: "es", label: "Spanish" },
  { code: "fr", label: "French" },
  { code: "pl", label: "Polish" },
  { code: "pt", label: "Portuguese" },
  { code: "ru", label: "Russian" },
];

export const TASK_TYPE_LABELS: Record<GiveawayTaskType, string> = {
  [GiveawayTaskType.YOUTUBE_LIKE]: "YouTube — Like video",
  [GiveawayTaskType.YOUTUBE_SUBSCRIBE]: "YouTube — Subscribe",
  [GiveawayTaskType.YOUTUBE_COMMENT]: "YouTube — Comment",
  [GiveawayTaskType.YOUTUBE_SECRET]: "YouTube — Secret",
  [GiveawayTaskType.INSTAGRAM_FOLLOW]: "Instagram — Follow",
  [GiveawayTaskType.INSTAGRAM_LIKE]: "Instagram — Like",
  [GiveawayTaskType.TIKTOK_FOLLOW]: "TikTok — Follow",
  [GiveawayTaskType.TIKTOK_LIKE]: "TikTok — Like",
  [GiveawayTaskType.X_LIKE]: "X — Like",
  [GiveawayTaskType.X_FOLLOW]: "X — Follow",
  [GiveawayTaskType.X_REPOST]: "X — Repost",
  [GiveawayTaskType.DISCORD_JOIN_SERVER]: "Discord — Join server",
  [GiveawayTaskType.EMAIL_SIGNUP]: "Email — Sign up",
  [GiveawayTaskType.SURVEY]: "Survey",
};

export const isValidTaskUrl = (url: string) =>
  /^https?:\/\/.+/.test(url.trim());

// Format an ISO/Date value into the local "YYYY-MM-DDTHH:mm" a datetime-local input expects
export function toDatetimeLocal(value: string | Date): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}
