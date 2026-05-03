import type { Prisma, Trade } from "@bloxswaps/database";
import { TradeItemRequestDto } from "@bloxswaps/dto";
import { Job } from "bullmq";
import Decimal from "decimal.js";
import { z } from "zod";
import { AuthenticatedSession } from "../auth/auth.types";
import {
  botAllocationItemSchema,
  botAllocationSchema,
  redisAllocationResultSchema,
} from "./trade.schemas";

export type PricedItemDetails = Prisma.ItemDetailsGetPayload<{
  include: { prices: true };
}>;

export type TradeWithBotTrades = Prisma.TradeGetPayload<{
  include: { botTrades: { include: { items: true } } };
}>;

export interface TradeStepContext {
  session: AuthenticatedSession;
}

export interface TradeCleanupJobData {
  tradeId: Trade["id"];
}

export interface TradeValues {
  netValue: Decimal;
  userItemsValue: Decimal;
  appItemsValue: Decimal;
}
export interface EnrichedTradeInput {
  items: ({ itemDetails: PricedItemDetails } & TradeItemRequestDto)[];
  values: TradeValues;
}

export interface PersistTradeInput extends EnrichedTradeInput {
  allocation: SuccessfulRedisAllocationResult["allocation"];
}

export type TradeCleanupJob = Job<TradeCleanupJobData, void, "cleanup">;

export type TradeJob = TradeCleanupJob;

export type BotAllocationItem = z.infer<typeof botAllocationItemSchema>;

export type BotAllocation = z.infer<typeof botAllocationSchema>;

export type RedisAllocationResult = z.infer<typeof redisAllocationResultSchema>;

export type SuccessfulRedisAllocationResult = Extract<
  RedisAllocationResult,
  { success: true }
>;

export type FailedRedisAllocationResult = Extract<
  RedisAllocationResult,
  { success: false }
>;

export type RedisAllocationInput = {
  appItems: EnrichedTradeInput["items"];
  userItems: EnrichedTradeInput["items"];
};

export type CreatedTrade = Prisma.TradeGetPayload<{
  include: {
    botTrades: {
      include: { items: { include: { price: true } }; bot: true };
    };
  };
}>;
