import { GiveawayTaskType } from "@bloxswaps/database";
import type { GiveawayTaskRequestDto } from "@bloxswaps/dto";
import {
  type DateValue,
  getLocalTimeZone,
  parseAbsoluteToLocal,
  type ZonedDateTime,
} from "@internationalized/date";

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
  [GiveawayTaskType.ROBLOX_JOIN_GROUP]: "Roblox — Join group",
  [GiveawayTaskType.ROBLOX_FOLLOW]: "Roblox — Follow account",
  [GiveawayTaskType.ROBLOX_PLAY_GAME]: "Roblox — Play game",
  [GiveawayTaskType.EMAIL_SIGNUP]: "Email — Sign up",
  [GiveawayTaskType.SURVEY]: "Survey",
  [GiveawayTaskType.TRUSTPILOT_REVIEW]: "Trustpilot — Leave a review",
};

export const isValidTaskUrl = (url: GiveawayTaskRequestDto["url"]) =>
  /^https?:\/\/.+/.test(url.trim());

// Bridge the giveaway DTO's `Date` to/from the DatePicker's @internationalized/date value
export const toDateValue = (value: string | Date): ZonedDateTime =>
  parseAbsoluteToLocal(new Date(value).toISOString());

export const fromDateValue = (value: DateValue): Date =>
  "timeZone" in value ? value.toDate() : value.toDate(getLocalTimeZone());
