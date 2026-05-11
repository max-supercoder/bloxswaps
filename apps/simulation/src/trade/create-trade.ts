import type { PrismaClient } from "@bloxswaps/database";
import { TradeRole } from "@bloxswaps/database";
import type { CreateTradeRequestDto } from "@bloxswaps/dto";
import Decimal from "decimal.js";
import type { AuthenticatedSession } from "../../../api/src/modules/auth/auth.types";
import type { TradeService as ApiTradeService } from "../../../api/src/modules/trade/trade.service";
import type { SeededData } from "../db/seed";

export interface SimulatedTrade {
  id: string;
  userId: string;
  user: { robloxUserId: string; robloxUsername: string };
  botTrades: SimulatedBotTrade[];
  netValue: Decimal;
}

export interface SimulatedBotTrade {
  id: number;
  botId: string;
  executionOrder: number;
  userItems: SimulatedTradeItem[];
  appItems: SimulatedTradeItem[];
}

export interface SimulatedTradeItem {
  itemDetailsId: string;
  inGameName: string;
  type: string;
  quantity: number;
  priceId: number;
  buyPrice: number;
  sellPrice: number;
}

/**
 * Create a trade by invoking the production trade pipeline
 * (`apiTradeService.createTrade`). This is the prod path: Lua allocation in
 * Redis → persist to Postgres → publish quantity. Sim used to write trades
 * straight to Postgres; that bypassed allocation and left Redis state stale.
 *
 * Shape of the returned `SimulatedTrade` is preserved for back-compat with
 * existing scenarios that destructure `botTrades`, `userItems`, etc.
 */
export async function createSimulatedTrade(
  apiTradeService: ApiTradeService,
  prisma: PrismaClient,
  seeded: SeededData,
  opts?: {
    userId?: string;
    giveItemCount?: number;
    receiveItemCount?: number;
    forceReceiveItemIds?: string[];
    forceReceiveQuantity?: number;
  },
): Promise<SimulatedTrade> {
  const userId = opts?.userId ?? randomFrom(seeded.userIds);
  const giveCount = opts?.giveItemCount ?? randomInt(1, 2);
  const receiveCount = opts?.receiveItemCount ?? randomInt(1, 2);
  const forceReceiveItemIds = opts?.forceReceiveItemIds;
  const forceReceiveQuantity = opts?.forceReceiveQuantity ?? 1;

  // Stay below INVENTORY_VERIFY_THRESHOLD (1000 coins) on both sides so the
  // pipeline's UserInventoryCheckStep auto-skips ownership verification — sim
  // doesn't seed UserInventory rows. Forced item IDs (hot-item-contention,
  // etc.) opt out of this and trust the caller to pick safe items.
  const tradableItems = forceReceiveItemIds
    ? seeded.items
    : seeded.items.filter((i) => i.marketPrice < 200);
  const shuffled = [...tradableItems].sort(() => Math.random() - 0.5);
  const giveItems = shuffled.slice(0, giveCount);

  const giveItemIds = new Set(giveItems.map((i) => i.id));
  const receivePool = forceReceiveItemIds
    ? seeded.items.filter((i) => forceReceiveItemIds.includes(i.id))
    : tradableItems.filter((i) => !giveItemIds.has(i.id));
  const receiveItems = forceReceiveItemIds
    ? receivePool
    : [...receivePool].sort(() => Math.random() - 0.5).slice(0, receiveCount);

  const request: CreateTradeRequestDto = {
    items: [
      ...giveItems.map((item) => ({
        itemDetailsId: item.id,
        quantity: randomInt(1, 2),
        tradeRole: TradeRole.USER,
      })),
      ...receiveItems.map((item) => ({
        itemDetailsId: item.id,
        quantity: forceReceiveItemIds ? forceReceiveQuantity : randomInt(1, 2),
        tradeRole: TradeRole.APP,
      })),
    ],
  };

  // Minimal session — pipeline steps only read `session.user.{id, roles}`.
  // Cast through unknown because AuthenticatedSession is the full express
  // Session type which has fields we don't need to fabricate.
  const session = {
    user: { id: userId, roles: [] as string[] },
  } as unknown as AuthenticatedSession;

  const trade = await apiTradeService.createTrade(request, session);

  // The pipeline omits `user` from the return; fetch it for the SimulatedTrade
  // shape that scenarios consume.
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: trade.userId },
    select: { robloxUserId: true, robloxUsername: true },
  });

  return {
    id: trade.id,
    userId: trade.userId,
    user: {
      robloxUserId: user.robloxUserId,
      robloxUsername: user.robloxUsername,
    },
    netValue: new Decimal(trade.netValue.toString()),
    // Sort by executionOrder ASC — assertExecutionOrder on the bot side requires
    // the user to visit bots in the order set by the allocator. The pipeline
    // returns botTrades in DB creation order, which doesn't always match.
    botTrades: [...trade.botTrades]
      .sort((a, b) => a.executionOrder - b.executionOrder)
      .map((bt) => ({
        id: bt.id,
        botId: bt.botId,
        executionOrder: bt.executionOrder,
        userItems: bt.items
          .filter((i) => i.tradeRole === TradeRole.USER)
          .map(mapTradeItem),
        appItems: bt.items
          .filter((i) => i.tradeRole === TradeRole.APP)
          .map(mapTradeItem),
      })),
  };
}

function mapTradeItem(item: {
  itemDetailsId: string;
  itemDetails: { inGameName: string; type: string };
  quantity: number;
  price: { id: number; buyPrice: unknown; sellPrice: unknown };
}): SimulatedTradeItem {
  return {
    itemDetailsId: item.itemDetailsId,
    inGameName: item.itemDetails.inGameName,
    type: item.itemDetails.type,
    quantity: item.quantity,
    priceId: item.price.id,
    buyPrice: Number(item.price.buyPrice),
    sellPrice: Number(item.price.sellPrice),
  };
}

function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}
