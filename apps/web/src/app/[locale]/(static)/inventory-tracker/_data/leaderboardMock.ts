import type { User } from "@bloxswaps/database";

export type LeaderboardEntry = {
  robloxUserId: User["robloxUserId"];
  robloxUsername: User["robloxUsername"];
  robloxDisplayName: User["robloxDisplayName"];
  avatarUrl: User["avatarUrl"];
  itemCount: number;
  totalInventoryValue: number;
};

// Invented rows — see PREVIEW_LEADERBOARD. Names must not resolve to real Roblox accounts.
export const MOCK_LEADERBOARD: LeaderboardEntry[] = [
  {
    robloxUserId: "sample-1",
    robloxUsername: "imsunny",
    robloxDisplayName: "imSunny",
    avatarUrl: null,
    itemCount: 412,
    totalInventoryValue: 1245000,
  },
  {
    robloxUserId: "sample-2",
    robloxUsername: "kochedy",
    robloxDisplayName: "Kochedy",
    avatarUrl: null,
    itemCount: 318,
    totalInventoryValue: 842110,
  },
  {
    robloxUserId: "sample-3",
    robloxUsername: "vazgen",
    robloxDisplayName: "Vazgen",
    avatarUrl: null,
    itemCount: 276,
    totalInventoryValue: 688940,
  },
  {
    robloxUserId: "sample-4",
    robloxUsername: "sparkleee",
    robloxDisplayName: "Sparkleee",
    avatarUrl: null,
    itemCount: 264,
    totalInventoryValue: 610000,
  },
  {
    robloxUserId: "sample-5",
    robloxUsername: "mrsnowman",
    robloxDisplayName: "MrSnowman",
    avatarUrl: null,
    itemCount: 241,
    totalInventoryValue: 549000,
  },
  {
    robloxUserId: "sample-6",
    robloxUsername: "frosted",
    robloxDisplayName: "Frosted",
    avatarUrl: null,
    itemCount: 233,
    totalInventoryValue: 488000,
  },
  {
    robloxUserId: "sample-7",
    robloxUsername: "candycorn",
    robloxDisplayName: "CandyCorn",
    avatarUrl: null,
    itemCount: 209,
    totalInventoryValue: 427000,
  },
  {
    robloxUserId: "sample-8",
    robloxUsername: "prismatic",
    robloxDisplayName: "Prismatic",
    avatarUrl: null,
    itemCount: 174,
    totalInventoryValue: 305000,
  },
  {
    robloxUserId: "sample-9",
    robloxUsername: "nightblade",
    robloxDisplayName: "Nightblade",
    avatarUrl: null,
    itemCount: 168,
    totalInventoryValue: 244000,
  },
  {
    robloxUserId: "sample-10",
    robloxUsername: "batwingbandit",
    robloxDisplayName: "Batwing Bandit",
    avatarUrl: null,
    itemCount: 139,
    totalInventoryValue: 198500,
  },
  {
    robloxUserId: "sample-11",
    robloxUsername: "seerseeker",
    robloxDisplayName: "Seer Seeker",
    avatarUrl: null,
    itemCount: 121,
    totalInventoryValue: 164200,
  },
  {
    robloxUserId: "sample-12",
    robloxUsername: "eternaltrader",
    robloxDisplayName: "Eternal",
    avatarUrl: null,
    itemCount: 108,
    totalInventoryValue: 131900,
  },
];
