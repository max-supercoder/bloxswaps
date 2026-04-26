import type { Prisma, Trade, TradeRole } from "@bloxswaps/database";
import { TradeItemRequestDto } from "@bloxswaps/dto";
import { Job } from "bullmq";
import { AuthenticatedSession } from "../auth/auth.types";
import { PrismaService } from "../prisma/prisma.service";
import { RedisService } from "../redis/redis.service";

export type PricedItemDetails = Prisma.ItemDetailsGetPayload<{
  include: { prices: true };
}>;

export type TradeMapEntry = TradeItemRequestDto & {
  itemDetails: PricedItemDetails;
};

export type TradeMap = {
  giveItems: TradeMapEntry[];
  receiveItems: TradeMapEntry[];
};

export type Allocation = Record<
  string,
  { appItems: { itemDetailsId: string; priceId: number; quantity: number }[] }
>;

export type ItemInput = {
  quantity: number;
  tradeRole: TradeRole;
  itemDetailsId: string;
  priceId: number;
};

export type ExpiredTrade = Prisma.TradeGetPayload<{
  include: { botTrades: { include: { items: true } } };
}>;

export interface TradeStepContext {
  session: AuthenticatedSession;
  prisma: PrismaService;
  redis: RedisService;
}

export interface TradeCleanupJobData {
  tradeId: Trade["id"];
}

export type TradeCleanupJob = Job<TradeCleanupJobData, void, "cleanup">;

export type TradeJob = TradeCleanupJob;
