import { prisma, Prisma, PrismaClient, TradeRole, TradeStatus } from '@bloxswaps/database';
import { Decimal } from 'decimal.js';
import { TradeItems } from '../../types/structure.types.js';
import { GameTradeItem } from '../websocket/game-session-manager.js';
import { quantityCalculator } from './quantity-calculator.js';

const tradeInclude = {
  items: {
    include: {
      itemDetails: true,
      price: true,
    },
  },
  affiliateTrade: true,
  user: {
    include: {
      appliedAffiliateCode: true,
    },
  },
} as const;

export type TradeWithAllRelations = Prisma.TradeGetPayload<{ include: typeof tradeInclude }>;

export type TradeCompleteData = {
  id: string;
  status: TradeStatus;
  reason?: string;
};

export type UserTrade = {
  roles: string[];
  hasTrade: boolean;
  status: TradeStatus;
  trade: (Omit<TradeWithAllRelations, 'items'> & { items: TradeItems }) | null;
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

function acquireTradeLock(tradeId: string): Promise<() => void> {
  let release: () => void;
  const prev = tradeStatusLocks.get(tradeId) || Promise.resolve();
  const lock = new Promise<void>((resolve) => (release = resolve));
  tradeStatusLocks.set(
    tradeId,
    prev.then(() => lock)
  );
  return prev.then(() => release!);
}

export const tradeService = {
  /**
   * Get a trade by id
   * @param tradeId Trade ID
   */
  getTradeById: async (
    tradeId: string,
    inProgressOnly = false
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
    }[]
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

      if (tradeRole === TradeRole.GIVE) {
        result.giveItems.push({
          name: itemName,
          quantity,
          category: 'Weapons',
        });
      } else if (tradeRole === TradeRole.RECEIVE) {
        result.receiveItems.push({
          name: itemName,
          quantity,
          category: 'Weapons',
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

      // Get the current status of the trade in database
      const siteStatus = trade.status;

      // Separate items by role
      const giveItems = trade.items.filter((item) => item.tradeRole === TradeRole.GIVE);
      const receiveItems = trade.items.filter((item) => item.tradeRole === TradeRole.RECEIVE);

      // Format items for inventory updates
      const giveItemsForInventory =
        giveItems?.map((item) => ({
          itemDetailsId: item.itemDetailsId,
          quantity: item.quantity,
        })) || [];

      const receiveItemsForInventory =
        receiveItems?.map((item) => ({
          itemDetailsId: item.itemDetailsId,
          quantity: item.quantity,
        })) || [];

      // Use a transaction to ensure all operations complete together
      await prisma.$transaction(async (tx) => {
        if (status === TradeStatus.COMPLETED) {
          // Get user and calculate balance changes
          const user = trade.user;

          const givenItemsValue =
            giveItems?.reduce((total, item) => {
              const itemValue = new Decimal(item.price.buyPrice).times(item.quantity);
              return total.plus(itemValue);
            }, new Decimal(0)) || new Decimal(0);

          const receivedItemsValue =
            receiveItems?.reduce((total, item) => {
              const itemValue = new Decimal(item.price.sellPrice).times(item.quantity);
              return total.plus(itemValue);
            }, new Decimal(0)) || new Decimal(0);

          // Update user balance using Decimal arithmetic
          const currentBalance =
            user.siteBalance instanceof Decimal
              ? user.siteBalance
              : new Decimal(user.siteBalance || 0);

          let newBalance = currentBalance.plus(givenItemsValue).minus(receivedItemsValue);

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
                newBalance = newBalance.plus(goal.reward);
                console.log(
                  `User ${user.id} reached milestone of ${goal.amount} and earned a bonus of ${goal.reward}`
                );
              }
            }
          }

          await tx.user.update({
            where: { id: user.id },
            data: { siteBalance: newBalance },
          });

          await tradeService.handleAffiliateCalculations(
            tx,
            trade,
            givenItemsValue,
            receivedItemsValue
          );

          if (siteStatus === TradeStatus.CANCELLED) {
            console.log(
              `Trade ${id} was completed in-game but was previously cancelled on site - recalculating quantities`
            );
          }
        } else if (status === TradeStatus.CANCELLED && siteStatus !== TradeStatus.CANCELLED) {
          console.log(`Trade ${id} was cancelled - will recalculate quantities`);
        }

        // Update the trade status
        await tx.trade.update({
          where: { id },
          data: { status: status, reason },
        });
      });

      // After the transaction, recalculate quantities for all affected items
      const allAffectedItemIds = [
        ...giveItemsForInventory.map((item) => item.itemDetailsId),
        ...receiveItemsForInventory.map((item) => item.itemDetailsId),
      ];

      if (allAffectedItemIds.length > 0) {
        console.log(
          `Recalculating quantities for ${allAffectedItemIds.length} items affected by trade ${id} status change to ${status}`
        );
        await quantityCalculator.updateMultipleItemQuantities(allAffectedItemIds);
        console.log(`Quantity recalculation completed for trade ${id}`);
      }

      return { success: true };
    } catch (error: any) {
      console.error('Trade status update error:', error);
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
    givenItemsValue: Decimal,
    receivedItemsValue: Decimal
  ) => {
    console.log(
      `[handleAffiliateCalculations] Starting affiliate calculations for trade ${trade.id}`,
      {
        tradeId: trade.id,
        userId: trade.userId,
        givenItemsValue: givenItemsValue.toString(),
        receivedItemsValue: receivedItemsValue.toString(),
        hasAffiliateCode: !!trade.user.appliedAffiliateCode,
        affiliateCodeId: trade.user.appliedAffiliateCode?.id || null,
      }
    );

    try {
      // Only calculate affiliates if trade is profitable for platform
      const isUnprofitableTrade = receivedItemsValue.greaterThan(0) && receivedItemsValue.greaterThan(givenItemsValue);

      if (!trade.user.appliedAffiliateCode || givenItemsValue.isZero() || isUnprofitableTrade) {
        let reason = 'Unknown';
        if (!trade.user.appliedAffiliateCode) {
          reason = 'No affiliate code applied';
        } else if (givenItemsValue.isZero()) {
          reason = 'No items given (zero value)';
        } else if (isUnprofitableTrade) {
          reason = 'Trade unprofitable for platform';
        }

        console.log(
          `[handleAffiliateCalculations] Skipping affiliate calculations for trade ${trade.id}:`,
          {
            reason,
            hasAffiliateCode: !!trade.user.appliedAffiliateCode,
            givenItemsValue: givenItemsValue.toString(),
            receivedItemsValue: receivedItemsValue.toString(),
            tradeId: trade.id,
          }
        );
        return;
      }

      let profitBase: Decimal;
      if (receivedItemsValue.isZero()) {
        // Sell-to-site: affiliate gets percentage of full transaction value
        profitBase = givenItemsValue;
      } else {
        // Item-for-item trade: affiliate gets percentage of platform's profit
        profitBase = givenItemsValue.minus(receivedItemsValue);
      }
      // Calculate the profit to give to the user
      const affiliateProfit = profitBase.times(AFFILIATE_COMMISSION_RATE).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

      console.log(
        `[handleAffiliateCalculations] Calculated affiliate values for trade ${trade.id}:`,
        {
          tradeId: trade.id,
          tradeGiveValue: givenItemsValue.toString(),
          receivedItemsValue: receivedItemsValue.toString(),
          profitBase: profitBase.toString(),
          affiliateProfit: affiliateProfit.toString(),
          affiliateCodeId: trade.user.appliedAffiliateCode.id,
        }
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
        }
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
          receivedItemsValue: receivedItemsValue.toString(),
        }
      );
      // Don't throw error to prevent trade completion from failing
    }
  },

  validateTradeItems: async (tradeId: string, actualItems: GameTradeItem[]) => {
    const trade = await tradeService.getTradeById(tradeId);
    if (!trade) {
      return { isValid: false, reason: 'Trade not found' };
    }

    const expectedItems = trade.items.filter((item) => item.tradeRole === TradeRole.GIVE);

    for (const item of expectedItems) {
      const actualItem = actualItems.find((i) => i.name === item.itemDetails.inGameName);
      if (!actualItem) {
        return { isValid: false, reason: 'Missing item' };
      }

      if (actualItem.quantity < item.quantity) {
        return { isValid: false, reason: 'Insufficient quantity' };
      }
    }

    return { isValid: true, reason: 'Trade items match expected items' };
  },
};
