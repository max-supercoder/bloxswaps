import {
  BotTradeStatus,
  prisma,
  type Prisma,
  SiteBalanceTransactionReason,
  TradeRole,
  TradeStatus,
} from "@bloxswaps/database";
import { Decimal } from "decimal.js";
import type { TradeItems } from "../../types/structure.types.js";
import { inventoryService } from "./inventory.js";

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
  const lock = new Promise<void>((resolve) => {
    release = resolve;
  });
  tradeStatusLocks.set(
    tradeId,
    prev.then(() => lock),
  );
  return prev.then(() => release);
}

export const tradeService = {
  /**
   * Mark current bot's trade as completed; if all botTrades completed, complete parent trade
   */
  completeBotTrade: async (botTradeId: number, botId: string) => {
    const { shouldCompleteParent, parentTradeId } = await prisma.$transaction(async (tx) => {
      // Load items for this botTrade
      const botTrade = await tx.botTrade.findFirst({
        where: { id: botTradeId, botId },
        include: { items: { include: { price: true } }, trade: true },
      });

      if (!botTrade) {
        throw new Error(`Bot trade not found for bot ${botId} and bot trade id ${botTradeId}`);
      }

      const parent = botTrade.trade;

      // transition the botTrade status to COMPLETED
      const updated = await tx.botTrade.updateMany({
        where: { id: botTrade.id, status: { not: BotTradeStatus.COMPLETED } },
        data: { status: BotTradeStatus.COMPLETED },
      });

      // Check if all botTrades are completed
      const incompleteBotTradesCount = await tx.botTrade.count({
        where: { tradeId: parent.id, status: { not: BotTradeStatus.COMPLETED } },
      });

      // only settle user balance if this botTrade was actually updated
      if (updated.count > 0) {
        // settle user balance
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

        const net = givenItemsValue
          .minus(receivedItemsValue)
          .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

        console.log(`Net value for bot trade ${botTrade.id}: ${net.toString()}`);

        const { siteBalance: endingSiteBalance } = await tx.user.update({
          where: { id: parent.userId },
          data: { siteBalance: { increment: net } },
        });

        await tx.siteBalanceTransaction.create({
          data: {
            userId: parent.userId,
            amount: net,
            startingSiteBalance: endingSiteBalance
              .minus(net)
              .toDecimalPlaces(2, Decimal.ROUND_HALF_UP),
            endingSiteBalance,
            tradeId: botTrade.tradeId,
            botTradeId: botTrade.id,
            reason: SiteBalanceTransactionReason.TRADE,
          },
        });
      }

      return { shouldCompleteParent: incompleteBotTradesCount === 0, parentTradeId: parent.id };
    });

    if (shouldCompleteParent) {
      await tradeService.updateTradeStatus({
        id: parentTradeId,
        status: TradeStatus.COMPLETED,
      });
    }

    inventoryService.settleTradeItemQuantitiesOnComplete(botTradeId).catch((error) => {
      console.error("error", `Failed to revalidate trade item quantities after trade`, {
        botId,
        tradeId: botTradeId,
        error,
      });
    });

    return { success: true };
  },

  /**
   * Cancel the parent trade and mark all children botTrades as CANCELLED
   */
  cancelEntireTrade: async (tradeId: string, reason?: string) => {
    await prisma.$transaction(async (tx) => {
      const cancelledBotTrades = await tx.botTrade.updateManyAndReturn({
        where: { tradeId, status: BotTradeStatus.IN_PROGRESS },
        data: { status: BotTradeStatus.CANCELLED },
      });

      for (const botTrade of cancelledBotTrades) {
        await inventoryService.releaseReservedItems(tx, botTrade.id);
      }
    });

    // if some were completed, we need to update the trade status to PARTIALLY_COMPLETED
    const completedCount = await prisma.botTrade.count({
      where: { tradeId, status: BotTradeStatus.COMPLETED },
    });

    await tradeService.updateTradeStatus({
      id: tradeId,
      status: completedCount > 0 ? TradeStatus.PARTIALLY_COMPLETED : TradeStatus.CANCELLED,
      reason,
    });

    return { success: true };
  },
  /**
   * Get a parent trade by id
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
   * Find the most recent non-completed bot trade for a given bot.
   * Used as a fallback when in-memory trade state is missing.
   */
  getLatestBotTradeForBot: async (botId: string): Promise<BotTradeWithAllRelations | null> => {
    return prisma.botTrade.findFirst({
      where: { botId, status: { not: BotTradeStatus.COMPLETED } },
      include: botTradeInclude,
      orderBy: { id: "desc" },
    });
  },

  /**
   * Get trade details for a specific user
   * @param robloxUsername - The Roblox ID of the user to get the trade for
   * @returns The trade with all relations if found, otherwise null
   */
  getUserTrade: async (robloxUsername: string): Promise<TradeWithAllRelations | null> => {
    try {
      const trade = await prisma.trade.findFirst({
        where: {
          user: {
            robloxUsername: {
              equals: robloxUsername,
              mode: "insensitive",
            },
          },
          status: TradeStatus.IN_PROGRESS,
        },
        include: tradeInclude,
      });

      return trade;
    } catch (error) {
      console.error(`Failed to get trade for user ${robloxUsername}:`, error);
      return null;
    }
  },

  /**
   * Update the status of a parent trade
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

      await prisma.trade.update({
        where: { id },
        data: { status: status, reason },
      });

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
                const { siteBalance: endingSiteBalance } = await tx.user.update({
                  where: { id: user.id },
                  data: {
                    siteBalance: {
                      increment: goal.reward,
                    },
                  },
                });

                await tx.siteBalanceTransaction.create({
                  data: {
                    userId: user.id,
                    amount: goal.reward,
                    startingSiteBalance: endingSiteBalance.minus(goal.reward),
                    endingSiteBalance,
                    tradeId: trade.id,
                    reason: SiteBalanceTransactionReason.BONUS,
                  },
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
};
