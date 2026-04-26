import type { Prisma, Trade } from "@bloxswaps/database";
import { TradeItemRequestDto } from "@bloxswaps/dto";
import { Job } from "bullmq";
import { AuthenticatedSession } from "../auth/auth.types";
import { PrismaService } from "../prisma/prisma.service";
import { RedisService } from "../redis/redis.service";
import { SettingService } from "../setting/setting.service";
import { UserService } from "../user/user.service";

export type PricedItemDetails = Prisma.ItemDetailsGetPayload<{
  include: { prices: true };
}>;

export type ExpiredTrade = Prisma.TradeGetPayload<{
  include: { botTrades: { include: { items: true } } };
}>;

export interface EnrichedTradeInput {
  items: ({ itemDetails: PricedItemDetails } & TradeItemRequestDto)[];
}

export interface TradeStepContext {
  session: AuthenticatedSession;
  prisma: PrismaService;
  redis: RedisService;
  userService: UserService;
  settingService: SettingService;
}

export interface TradeCleanupJobData {
  tradeId: Trade["id"];
}

export type TradeCleanupJob = Job<TradeCleanupJobData, void, "cleanup">;

export type TradeJob = TradeCleanupJob;
