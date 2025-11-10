import { BotTradeStatus, prisma, Prisma, TradeRole, TradeStatus } from "@bloxswaps/database";
import { Decimal } from "decimal.js";
import { TradeItems } from "../../types/structure.types.js";
import { GameTradeItem } from "../websocket/game-session-manager.js";
import { quantityCalculator } from "./quantity-calculator.js";

const tradeInclude = {
  botTrades: {
    include: {
      items: {
        include: {
          itemDetails: true,
          price: true,
          botTrade: true,
        },
      },
    },
    orderBy: { executionOrder: "asc" as const },
  },
  affiliateTrade: true,
  user: {
    include: {
      appliedAffiliateCode: true,
    },
  },
} as const;

const botTradeInclude = {
  trade: {
    include: {
      user: true,
    },
  },
  items: {
    include: {
      itemDetails: true,
      price: true,
    },
  },
} as const;

export type TradeWithAllRelations = Prisma.TradeGetPayload<{ include: typeof tradeInclude }>;

export type BotTradeWithAllRelations = Prisma.BotTradeGetPayload<{
  include: typeof botTradeInclude;
}>;

export type TradeCompleteData = {
  id: string;
  status: TradeStatus;
  reason?: string;
};

export type UserTrade = {
  roles: string[];
  hasTrade: boolean;
  status: TradeStatus;
  trade: (Omit<TradeWithAllRelations, "items"> & { items: TradeItems }) | null;
};

const PROGRESS_GOALS = [
  { amount: 100, reward: 5 },
  { amount: 500, reward: 25 },
  { amount: 1000, reward: 50 },
];

// Affiliate calculation constants
const AFFILIATE_COMMISSION_RATE = 0.1; // 10% of profit goes to affiliate

// Add a per-trade mutex to prevent concurrent updateTradeStatus calls
const tradeStatusLocks = new Map<string, Promise<void>>();

async function acquireTradeLock(tradeId: string): Promise<() => void> {
  let release: () => void;
  const prev = tradeStatusLocks.get(tradeId) || Promise.resolve();
  const lock = new Promise<void>((resolve) => (release = resolve));
  tradeStatusLocks.set(
    tradeId,
    prev.then(() => lock),
  );
  return prev.then(() => release);
}

export const tradeService = {
  /**
   * Update status of a single bot trade for a given trade and bot
   */
  setBotTradeStatus: async (tradeId: string, botId: string, status: BotTradeStatus) => {
    await prisma.botTrade.updateMany({
      where: { tradeId, botId },
      data: { status },
    });
    return { success: true };
  },

  /**
   * Mark current bot's trade as completed; if all botTrades completed, complete parent trade
   */
  completeBotTrade: async (botTradeId: number, botId: string) => {
    const completionDecision = await prisma.$transaction(
      async (tx): Promise<{ shouldCompleteParent: boolean; parentTradeId: string } | null> => {
        // Load items for this botTrade
        const botTrade = await tx.botTrade.findFirst({
          where: { id: botTradeId, botId },
          include: { items: { include: { price: true } }, trade: true },
        });

        if (!botTrade) {
          throw new Error(`Bot trade not found for bot ${botId} and bot trade id ${botTradeId}`);
        }

        const parent = botTrade.trade;

        // Atomically transition to COMPLETED; only the first transition settles balance
        const updated = await tx.botTrade.updateMany({
          where: { id: botTrade.id, status: { not: BotTradeStatus.COMPLETED } },
          data: { status: BotTradeStatus.COMPLETED },
        });

        if (updated.count > 0) {
          const givenItemsValue = botTrade.items
            .filter((i) => i.tradeRole === TradeRole.USER)
            .reduce(
              (acc, i) => acc.plus(new Decimal(i.price.buyPrice).times(i.quantity)),
              new Decimal(0),
            );
          const receivedItemsValue = botTrade.items
            .filter((i) => i.tradeRole === TradeRole.APP)
            .reduce(
              (acc, i) => acc.plus(new Decimal(i.price.sellPrice).times(i.quantity)),
              new Decimal(0),
            );
          const net = givenItemsValue.minus(receivedItemsValue);

          console.log(`Net value for bot trade ${botTrade.id}: ${net.toString()}`);

          await tx.user.update({
            where: { id: parent.userId },
            data: { siteBalance: { increment: net } },
          });

          const remainingNotCompleted = await tx.botTrade.count({
            where: { tradeId: parent.id, status: { not: BotTradeStatus.COMPLETED } },
          });

          // Only complete the parent trade when every bot trade has completed successfully
          if (remainingNotCompleted === 0) {
            return { shouldCompleteParent: true, parentTradeId: parent.id };
          }

          return { shouldCompleteParent: false, parentTradeId: parent.id };
        }

        return { shouldCompleteParent: false, parentTradeId: parent.id };
      },
    );

    if (completionDecision?.shouldCompleteParent) {
      await tradeService.updateTradeStatus({
        id: completionDecision.parentTradeId,
        status: TradeStatus.COMPLETED,
      });
    }

    return { success: true };
  },

  cancelBotTrade: async (botTradeId: number) => {
    await prisma.botTrade.update({
      where: { id: botTradeId },
      data: { status: BotTradeStatus.CANCELLED },
    });
    return { success: true };
  },

  /**
   * Cancel entire trade and mark all botTrades as CANCELLED
   */
  cancelEntireTrade: async (tradeId: string, reason?: string) => {
    await prisma.$transaction(async (tx) => {
      await tx.botTrade.updateMany({
        where: { tradeId, status: BotTradeStatus.IN_PROGRESS },
        data: { status: BotTradeStatus.CANCELLED },
      });
    });

    // if some were completed, we need to update the trade status to PARTIALLY_COMPLETED
    const completedCount = await prisma.botTrade.count({
      where: { tradeId, status: BotTradeStatus.COMPLETED },
    });
    if (completedCount > 0) {
      await tradeService.updateTradeStatus({
        id: tradeId,
        status: TradeStatus.PARTIALLY_COMPLETED,
        reason,
      });
    } else {
      await tradeService.updateTradeStatus({ id: tradeId, status: TradeStatus.CANCELLED, reason });
    }
    return { success: true };
  },
  /**
   * Get a trade by id
   * @param tradeId Trade ID
   */
  getTradeById: async (
    tradeId: string,
    inProgressOnly = false,
  ): Promise<TradeWithAllRelations | null> => {
    if (inProgressOnly) {
      const trade = await prisma.trade.findFirst({
        where: { id: tradeId, status: TradeStatus.IN_PROGRESS },
        include: tradeInclude,
      });
      return trade;
    }
    const trade = await prisma.trade.findUnique({
      where: { id: tradeId },
      include: tradeInclude,
    });
    return trade;
  },

  /**
   * Get a bot trade by id
   * @param botTradeId Bot trade ID
   */
  getBotTradeById: async (
    botTradeId: number,
    inProgressOnly = false,
  ): Promise<BotTradeWithAllRelations | null> => {
    if (inProgressOnly) {
      const botTrade = await prisma.botTrade.findFirst({
        where: { id: botTradeId, status: BotTradeStatus.IN_PROGRESS },
        include: botTradeInclude,
      });
      return botTrade;
    }
    const botTrade = await prisma.botTrade.findUnique({
      where: { id: botTradeId },
      include: botTradeInclude,
    });
    return botTrade;
  },

  /**
   * Get trade details for a specific user
   * @param robloxUserId - The Roblox ID of the user to get the trade for
   * @returns The trade with all relations if found, otherwise null
   */
  async getUserTrade(robloxUserId: string): Promise<TradeWithAllRelations | null> {
    try {
      const trade = await prisma.trade.findFirst({
        where: {
          user: {
            robloxUserId,
          },
          status: TradeStatus.IN_PROGRESS,
        },
        include: tradeInclude,
      });

      return trade;
    } catch (error) {
      console.error(`Failed to get trade for user ${robloxUserId}:`, error);
      return null;
    }
  },

  /**
   * Format trade items from the TradeItem model into the categorized structure
   * @param tradeItems - Array of trade items including their itemDetails relation
   * @returns Formatted trade items categorized by direction (give/receive)
   */
  formatTradeItems(
    tradeItems: {
      itemDetails: { inGameName: string };
      tradeRole: TradeRole;
      quantity: number;
    }[],
  ): TradeItems {
    // Create the expected format with giveItems and receiveItems categories
    const result: TradeItems = {
      giveItems: [],
      receiveItems: [],
    };

    // Skip processing if no items
    if (!tradeItems?.length) {
      return result;
    }

    // Filter out items with missing details first
    const validItems = tradeItems.filter((item) => item.itemDetails?.inGameName);

    // Log any invalid items
    const invalidCount = tradeItems.length - validItems.length;
    if (invalidCount > 0) {
      console.warn(`Skipping ${invalidCount} trade items with missing details`);
    }

    // Process valid items more efficiently
    for (const item of validItems) {
      const { itemDetails, tradeRole, quantity } = item;
      const itemName = itemDetails.inGameName;

      if (tradeRole === TradeRole.USER) {
        result.giveItems.push({
          name: itemName,
          quantity,
          category: "Weapons",
        });
      } else if (tradeRole === TradeRole.APP) {
        result.receiveItems.push({
          name: itemName,
          quantity,
          category: "Weapons",
        });
      } else {
        console.warn(`Unknown trade role for item: ${itemName}`, tradeRole);
      }
    }

    return result;
  },

  /**
   * Update the status of a trade
   * @param data The trade data
   */
  updateTradeStatus: async (data: TradeCompleteData) => {
    const { id, status, reason } = data;
    const releaseLock = await acquireTradeLock(id);
    try {
      // Get the trade with its items
      const trade = await tradeService.getTradeById(id);

      if (!trade) {
        throw new Error(`Trade not found: ${id}`);
      }

      // Separate items by role (flatten across bot trades)
      const flatItems = trade.botTrades.flatMap((bt) => bt.items);
      const userItems = flatItems.filter((item) => item.tradeRole === TradeRole.USER);
      const appItems = flatItems.filter((item) => item.tradeRole === TradeRole.APP);

      // Format items for inventory updates
      const userItemsForInventory =
        userItems?.map((item) => ({
          itemDetailsId: item.itemDetailsId,
          quantity: item.quantity,
        })) || [];

      const appItemsForInventory =
        appItems?.map((item) => ({
          itemDetailsId: item.itemDetailsId,
          quantity: item.quantity,
        })) || [];

      // Use a transaction to ensure all operations complete together
      await prisma.trade.update({
        where: { id },
        data: { status: status, reason },
      });

      // After the transaction, recalculate quantities for all affected items
      const allAffectedItemIds = [
        ...userItemsForInventory.map((item) => item.itemDetailsId),
        ...appItemsForInventory.map((item) => item.itemDetailsId),
      ];

      if (allAffectedItemIds.length > 0) {
        console.log(
          `Recalculating quantities for ${allAffectedItemIds.length} items affected by trade ${id} status change to ${status}`,
        );
        await quantityCalculator.updateMultipleItemQuantities(allAffectedItemIds);
        console.log(`Quantity recalculation completed for trade ${id}`);
      }

      if (trade.user.appliedAffiliateCode && status === TradeStatus.COMPLETED) {
        await prisma.$transaction(async (tx) => {
          // Get user and calculate balance changes
          const user = trade.user;

          // Calculate profit per item as (marketPrice - buyPrice) * quantity for given items only
          const totalProfit =
            userItems?.reduce((total, item) => {
              const buyPrice = new Decimal(item.price.buyPrice);
              const sellPrice = new Decimal(item.price.sellPrice);
              const marketPrice = new Decimal(item.price.marketPrice);
              let profit = marketPrice.minus(buyPrice).times(item.quantity);
              if (profit.isNegative()) {
                // (buyPrice + sellPrice) / 2
                const averagePrice = buyPrice.plus(sellPrice).div(2);
                profit = averagePrice.minus(buyPrice).times(item.quantity);
              }
              return total.plus(profit);
            }, new Decimal(0)) || new Decimal(0);

          const givenItemsValue =
            userItems?.reduce((total, item) => {
              const itemValue = new Decimal(item.price.buyPrice).times(item.quantity);
              return total.plus(itemValue);
            }, new Decimal(0)) || new Decimal(0);

          const currentBalance =
            user.siteBalance instanceof Decimal
              ? user.siteBalance
              : new Decimal(user.siteBalance || 0);

          if (trade.user.appliedAffiliateCode) {
            const previousTotalTradeValue =
              (
                await tx.affiliateTrade.aggregate({
                  _sum: {
                    tradeGiveValue: true,
                  },
                  where: {
                    userId: user.id,
                  },
                })
              )._sum.tradeGiveValue || new Decimal(0);

            const newTotalTradeValue = previousTotalTradeValue.plus(givenItemsValue);

            for (const goal of PROGRESS_GOALS) {
              if (
                previousTotalTradeValue.lessThan(goal.amount) &&
                newTotalTradeValue.greaterThanOrEqualTo(goal.amount)
              ) {
                await tx.user.update({
                  where: { id: user.id },
                  data: { siteBalance: currentBalance.plus(goal.reward) },
                });
                console.log(
                  `User ${user.id} reached milestone of ${goal.amount} and earned a bonus of ${goal.reward}`,
                );
              }
            }
          }

          await tradeService.handleAffiliateCalculations(tx, trade, totalProfit, givenItemsValue);

          // Update the trade status
          await tx.trade.update({
            where: { id },
            data: { status: status, reason },
          });
        });
      }

      return { success: true };
    } catch (error: any) {
      console.error("Trade status update error:", error);
      return { success: false, error: error.message };
    } finally {
      releaseLock();
      tradeStatusLocks.delete(id);
    }
  },

  /**
   * Handle affiliate calculations when a trade is completed
   */
  handleAffiliateCalculations: async (
    tx: Prisma.TransactionClient,
    trade: TradeWithAllRelations,
    totalProfit: Decimal,
    givenItemsValue: Decimal,
  ) => {
    console.log(
      `[handleAffiliateCalculations] Starting affiliate calculations for trade ${trade.id}`,
      {
        tradeId: trade.id,
        userId: trade.userId,
        totalProfit: totalProfit.toString(),
        givenItemsValue: givenItemsValue.toString(),
        hasAffiliateCode: !!trade.user.appliedAffiliateCode,
        affiliateCodeId: trade.user.appliedAffiliateCode?.id || null,
      },
    );

    try {
      // Only calculate affiliates if user has an affiliate code and given value > 0
      if (!trade.user.appliedAffiliateCode) {
        console.log(
          `[handleAffiliateCalculations] Skipping affiliate calculations for trade ${trade.id}:`,
          {
            reason: "No affiliate code applied",
            hasAffiliateCode: !!trade.user.appliedAffiliateCode,
            tradeId: trade.id,
          },
        );
        return;
      }

      // Calculate affiliate profit as percentage of total profit from given items
      const affiliateProfit = totalProfit
        .times(AFFILIATE_COMMISSION_RATE)
        .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

      console.log(
        `[handleAffiliateCalculations] Calculated affiliate values for trade ${trade.id}:`,
        {
          tradeId: trade.id,
          tradeGiveValue: givenItemsValue.toString(),
          totalProfit: totalProfit.toString(),
          affiliateProfit: affiliateProfit.toString(),
          affiliateCodeId: trade.user.appliedAffiliateCode.id,
        },
      );

      const affiliateTradeResult = await tx.affiliateTrade.create({
        data: {
          affiliateCodeId: trade.user.appliedAffiliateCode.id,
          tradeId: trade.id,
          userId: trade.userId,
          tradeGiveValue: givenItemsValue,
          affiliateProfit: affiliateProfit,
        },
      });

      console.log(
        `[handleAffiliateCalculations] Successfully created affiliate trade for trade ${trade.id}:`,
        {
          affiliateTradeId: affiliateTradeResult.id,
          tradeId: trade.id,
          affiliateCodeId: trade.user.appliedAffiliateCode.id,
          affiliateProfit: affiliateProfit.toString(),
        },
      );
    } catch (error) {
      console.error(
        `[handleAffiliateCalculations] Error handling affiliate calculations for trade ${trade.id}:`,
        {
          error: error instanceof Error ? error.message : error,
          errorStack: error instanceof Error ? error.stack : undefined,
          tradeId: trade.id,
          userId: trade.userId,
          givenItemsValue: givenItemsValue.toString(),
          totalProfit: totalProfit.toString(),
        },
      );
      // Don't throw error to prevent trade completion from failing
    }
  },

  validateTradeItems: async (tradeId: string, actualItems: GameTradeItem[]) => {
    const trade = await tradeService.getTradeById(tradeId);
    if (!trade) {
      return { isValid: false, reason: "Trade not found" };
    }

    const flatItems = trade.botTrades.flatMap((bt) => bt.items);
    const expectedItems = flatItems.filter((item) => item.tradeRole === TradeRole.USER);

    for (const item of expectedItems) {
      const actualItem = actualItems.find((i) => i.name === item.itemDetails.inGameName);
      if (!actualItem) {
        return { isValid: false, reason: "Missing item" };
      }

      if (actualItem.quantity < item.quantity) {
        return { isValid: false, reason: "Insufficient quantity" };
      }
    }

    return { isValid: true, reason: "Trade items match expected items" };
  },
};
