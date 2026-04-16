import type { PrismaClient } from "@bloxswaps/database";
import Decimal from "decimal.js";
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
 * Create a realistic trade in the database, replicating the API's allocation logic.
 * Supports single-bot and multi-bot trades.
 */
export async function createSimulatedTrade(
  prisma: PrismaClient,
  seeded: SeededData,
  opts?: {
    /** Force specific user ID */
    userId?: string;
    /** Force multi-bot trade */
    multiBotCount?: number;
    /** How many give items (1-4) */
    giveItemCount?: number;
    /** How many receive items (1-4) */
    receiveItemCount?: number;
    /** Force specific receive items (by itemDetailsId) — for hot-item contention tests */
    forceReceiveItemIds?: string[];
    /** Quantity per forced receive item */
    forceReceiveQuantity?: number;
  },
): Promise<SimulatedTrade> {
  const userId = opts?.userId ?? randomFrom(seeded.userIds);
  const giveCount = opts?.giveItemCount ?? randomInt(1, 3);
  const receiveCount = opts?.receiveItemCount ?? randomInt(1, 3);
  const forceReceiveItemIds = opts?.forceReceiveItemIds;
  const forceReceiveQuantity = opts?.forceReceiveQuantity ?? 1;

  return prisma.$transaction(
    async (tx) => {
      // 1. Get user
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });

      // 2. Get bots ordered by IN_PROGRESS trade count (ascending)
      const bots = await tx.bot.findMany({ where: { enabled: true } });
      const loadCounts = await tx.botTrade.groupBy({
        by: ["botId"],
        where: { status: "IN_PROGRESS" },
        _count: { botId: true },
      });
      const loadMap = new Map(loadCounts.map((r) => [r.botId, r._count.botId]));
      bots.sort((a, b) => (loadMap.get(a.id) ?? 0) - (loadMap.get(b.id) ?? 0));

      const giveBot = bots[0];

      // 3. Pick random give items (USER items — what user gives to bot)
      const allItems = await tx.itemDetails.findMany({
        where: { id: { in: seeded.items.map((i) => i.id) } },
        include: {
          prices: { orderBy: { createdAt: "desc" }, take: 1 },
        },
      });

      const itemsWithPrices = allItems.filter((i) => i.prices.length > 0);
      const shuffled = [...itemsWithPrices].sort(() => Math.random() - 0.5);

      const giveItems = shuffled.slice(0, giveCount).map((item) => ({
        itemDetailsId: item.id,
        inGameName: item.inGameName,
        type: item.type,
        quantity: randomInt(1, 3),
        priceId: item.prices[0].id,
        buyPrice: Number(item.prices[0].buyPrice),
        sellPrice: Number(item.prices[0].sellPrice),
      }));

      // 4. Pick receive items (APP items — what bot gives to user)
      // If forced, target specific items; otherwise pick randomly
      const giveItemIds = new Set(giveItems.map((i) => i.itemDetailsId));
      const receivePool = forceReceiveItemIds
        ? itemsWithPrices.filter((i) => forceReceiveItemIds.includes(i.id))
        : itemsWithPrices.filter((i) => !giveItemIds.has(i.id));

      // Get bot inventories for available items
      const botInventories = await tx.botInventory.findMany({
        where: {
          itemDetailsId: { in: receivePool.map((i) => i.id) },
          quantity: { gt: 0 },
        },
      });

      // Get in-progress reservations
      const reservations = await tx.botTrade.findMany({
        where: { status: "IN_PROGRESS" },
        select: {
          botId: true,
          items: {
            where: {
              tradeRole: "APP",
              itemDetailsId: { in: receivePool.map((i) => i.id) },
            },
            select: { itemDetailsId: true, quantity: true },
          },
        },
      });

      // Build available map per bot per item
      const availableMap = new Map<string, Map<string, number>>();
      for (const inv of botInventories) {
        if (!availableMap.has(inv.botId))
          availableMap.set(inv.botId, new Map());
        availableMap.get(inv.botId)!.set(inv.itemDetailsId, inv.quantity);
      }
      // Subtract reservations
      for (const bt of reservations) {
        for (const item of bt.items) {
          const botMap = availableMap.get(bt.botId);
          if (botMap) {
            const current = botMap.get(item.itemDetailsId) ?? 0;
            botMap.set(
              item.itemDetailsId,
              Math.max(0, current - item.quantity),
            );
          }
        }
      }

      // Greedy allocation: prefer giveBot first
      const allocation = new Map<string, SimulatedTradeItem[]>();
      const receivePoolShuffled = forceReceiveItemIds
        ? receivePool // Keep order when forced
        : [...receivePool].sort(() => Math.random() - 0.5);
      const receiveItems: SimulatedTradeItem[] = [];

      const receiveLimit = forceReceiveItemIds
        ? receivePoolShuffled.length
        : Math.min(receiveCount, receivePoolShuffled.length);

      for (let i = 0; i < receiveLimit; i++) {
        const item = receivePoolShuffled[i];
        const wantQty = forceReceiveItemIds
          ? forceReceiveQuantity
          : randomInt(1, 2);
        let remaining = wantQty;

        // Try giveBot first, then others
        const botOrder = [
          giveBot.id,
          ...bots.filter((b) => b.id !== giveBot.id).map((b) => b.id),
        ];

        for (const botId of botOrder) {
          if (remaining <= 0) break;
          const available = availableMap.get(botId)?.get(item.id) ?? 0;
          const take = Math.min(available, remaining);
          if (take <= 0) continue;

          if (!allocation.has(botId)) allocation.set(botId, []);
          const tradeItem: SimulatedTradeItem = {
            itemDetailsId: item.id,
            inGameName: item.inGameName,
            type: item.type,
            quantity: take,
            priceId: item.prices[0].id,
            buyPrice: Number(item.prices[0].buyPrice),
            sellPrice: Number(item.prices[0].sellPrice),
          };
          allocation.get(botId)!.push(tradeItem);
          remaining -= take;

          // Track for event generation
          receiveItems.push(tradeItem);
        }
      }

      if (receiveItems.length === 0) {
        throw new Error(
          "No items available for receive side — bot inventories may be depleted",
        );
      }

      // 5. Calculate values
      const giveValue = giveItems.reduce(
        (sum, i) => sum.plus(new Decimal(i.buyPrice).times(i.quantity)),
        new Decimal(0),
      );
      const receiveValue = receiveItems.reduce(
        (sum, i) => sum.plus(new Decimal(i.sellPrice).times(i.quantity)),
        new Decimal(0),
      );
      const netValue = giveValue.minus(receiveValue).toDP(2);

      // 6. Decrement availableQuantity (atomic with WHERE gte guard)
      const receiveByItem = new Map<string, number>();
      for (const item of receiveItems) {
        receiveByItem.set(
          item.itemDetailsId,
          (receiveByItem.get(item.itemDetailsId) ?? 0) + item.quantity,
        );
      }

      for (const [itemDetailsId, qty] of receiveByItem) {
        const updated = await tx.itemDetails.updateMany({
          where: { id: itemDetailsId, availableQuantity: { gte: qty } },
          data: { availableQuantity: { decrement: qty } },
        });
        if (updated.count === 0) {
          throw new Error(
            `Item ${itemDetailsId} no longer available (needed ${qty})`,
          );
        }
      }

      // 7. Build bot trades
      const botTradeCreates: any[] = [];
      const allBotIds = new Set([giveBot.id, ...allocation.keys()]);
      let order = 0;

      for (const botId of allBotIds) {
        order++;
        const items: any[] = [];

        // USER items only on the giveBot
        if (botId === giveBot.id) {
          for (const gi of giveItems) {
            items.push({
              quantity: gi.quantity,
              tradeRole: "USER",
              itemDetails: { connect: { id: gi.itemDetailsId } },
              price: { connect: { id: gi.priceId } },
            });
          }
        }

        // APP items per allocation
        const appItems = allocation.get(botId) ?? [];
        for (const ai of appItems) {
          items.push({
            quantity: ai.quantity,
            tradeRole: "APP",
            itemDetails: { connect: { id: ai.itemDetailsId } },
            price: { connect: { id: ai.priceId } },
          });
        }

        if (items.length === 0) continue;

        botTradeCreates.push({
          executionOrder: order,
          bot: { connect: { id: botId } },
          items: { create: items },
        });
      }

      // 8. Create the trade
      const trade = await tx.trade.create({
        data: {
          user: { connect: { id: userId } },
          userItemsValue: giveValue.toNumber(),
          appItemsValue: receiveValue.toNumber(),
          netValue: netValue.toNumber(),
          botTrades: { create: botTradeCreates },
        },
        include: {
          user: true,
          botTrades: {
            include: {
              items: { include: { itemDetails: true, price: true } },
              bot: true,
            },
            orderBy: { executionOrder: "asc" },
          },
        },
      });

      // Map to SimulatedTrade
      return {
        id: trade.id,
        userId: trade.userId,
        user: {
          robloxUserId: trade.user.robloxUserId,
          robloxUsername: trade.user.robloxUsername,
        },
        botTrades: trade.botTrades.map((bt) => ({
          id: bt.id,
          botId: bt.botId,
          executionOrder: bt.executionOrder,
          userItems: bt.items
            .filter((i) => i.tradeRole === "USER")
            .map((i) => ({
              itemDetailsId: i.itemDetailsId,
              inGameName: i.itemDetails.inGameName,
              type: i.itemDetails.type,
              quantity: i.quantity,
              priceId: i.price.id,
              buyPrice: Number(i.price.buyPrice),
              sellPrice: Number(i.price.sellPrice),
            })),
          appItems: bt.items
            .filter((i) => i.tradeRole === "APP")
            .map((i) => ({
              itemDetailsId: i.itemDetailsId,
              inGameName: i.itemDetails.inGameName,
              type: i.itemDetails.type,
              quantity: i.quantity,
              priceId: i.price.id,
              buyPrice: Number(i.price.buyPrice),
              sellPrice: Number(i.price.sellPrice),
            })),
        })),
        netValue,
      };
    },
    { timeout: 10000 },
  );
}

function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}
