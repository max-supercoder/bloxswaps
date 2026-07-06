import { GiveawayTaskType } from "@bloxswaps/database";
import {
  ClipboardTextIcon,
  DiscordLogoIcon,
  EnvelopeSimpleIcon,
  GameControllerIcon,
  type Icon,
  InstagramLogoIcon,
  StarIcon,
  TiktokLogoIcon,
  UserPlusIcon,
  UsersThreeIcon,
  XLogoIcon,
  YoutubeLogoIcon,
} from "@phosphor-icons/react";

type TaskMeta = {
  Icon: Icon;
  // Brand color used to tint the task icon
  color: string;
};

export const GIVEAWAY_TASK_META: Record<GiveawayTaskType, TaskMeta> = {
  [GiveawayTaskType.YOUTUBE_LIKE]: { Icon: YoutubeLogoIcon, color: "#FF0000" },
  [GiveawayTaskType.YOUTUBE_SUBSCRIBE]: {
    Icon: YoutubeLogoIcon,
    color: "#FF0000",
  },
  [GiveawayTaskType.YOUTUBE_COMMENT]: {
    Icon: YoutubeLogoIcon,
    color: "#FF0000",
  },
  [GiveawayTaskType.YOUTUBE_SECRET]: {
    Icon: YoutubeLogoIcon,
    color: "#FF0000",
  },
  [GiveawayTaskType.INSTAGRAM_FOLLOW]: {
    Icon: InstagramLogoIcon,
    color: "#E1306C",
  },
  [GiveawayTaskType.INSTAGRAM_LIKE]: {
    Icon: InstagramLogoIcon,
    color: "#E1306C",
  },
  [GiveawayTaskType.TIKTOK_FOLLOW]: { Icon: TiktokLogoIcon, color: "#ffffff" },
  [GiveawayTaskType.TIKTOK_LIKE]: { Icon: TiktokLogoIcon, color: "#ffffff" },
  [GiveawayTaskType.X_LIKE]: { Icon: XLogoIcon, color: "#ffffff" },
  [GiveawayTaskType.X_FOLLOW]: { Icon: XLogoIcon, color: "#ffffff" },
  [GiveawayTaskType.X_REPOST]: { Icon: XLogoIcon, color: "#ffffff" },
  [GiveawayTaskType.DISCORD_JOIN_SERVER]: {
    Icon: DiscordLogoIcon,
    color: "#5865F2",
  },
  [GiveawayTaskType.ROBLOX_JOIN_GROUP]: {
    Icon: UsersThreeIcon,
    color: "#E2231A",
  },
  [GiveawayTaskType.ROBLOX_FOLLOW]: { Icon: UserPlusIcon, color: "#E2231A" },
  [GiveawayTaskType.ROBLOX_PLAY_GAME]: {
    Icon: GameControllerIcon,
    color: "#E2231A",
  },
  [GiveawayTaskType.EMAIL_SIGNUP]: {
    Icon: EnvelopeSimpleIcon,
    color: "#34d399",
  },
  [GiveawayTaskType.SURVEY]: { Icon: ClipboardTextIcon, color: "#34d399" },
  [GiveawayTaskType.TRUSTPILOT_REVIEW]: { Icon: StarIcon, color: "#00B67A" },
};
