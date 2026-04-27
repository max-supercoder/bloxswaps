import type { Prisma, Trade } from "@bloxswaps/database";
import { TradeItemRequestDto } from "@bloxswaps/dto";
import { Decimal } from "@prisma/client/runtime/library";
import { Job } from "bullmq";
import { AuthenticatedSession } from "../auth/auth.types";

export type PricedItemDetails = Prisma.ItemDetailsGetPayload<{
  include: { prices: true };
}>;

export type ExpiredTrade = Prisma.TradeGetPayload<{
  include: { botTrades: { include: { items: true } } };
}>;

export interface TradeValues {
  netValue: Decimal;
  userItemsValue: Decimal;
  appItemsValue: Decimal;
}
export interface EnrichedTradeInput {
  items: ({ itemDetails: PricedItemDetails } & TradeItemRequestDto)[];
  values: TradeValues;
}

export interface TradeStepContext {
  session: AuthenticatedSession;
}

export interface TradeCleanupJobData {
  tradeId: Trade["id"];
}

export type TradeCleanupJob = Job<TradeCleanupJobData, void, "cleanup">;

export type TradeJob = TradeCleanupJob;
