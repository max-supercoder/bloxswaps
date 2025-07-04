import { prisma, Trade, TradeRole, TradeStatus } from '@bloxswaps/database';
import { Decimal } from 'decimal.js';
import { TradeCompleteSchema } from '../../schemas/trade.schema.js';
import { TradeItems } from '../../types/structure.types.js';
import { inventoryService } from './inventory.js';
import { userService } from './user.js';

const PROGRESS_GOALS = [
  { amount: 100, reward: 5 },
  { amount: 500, reward: 25 },
  { amount: 1000, reward: 50 },
];

export const tradeService = {

  /**
   * Get a trade by id
   * @param tradeId Trade ID
   */
  getTradeById: async (tradeId: string) => {
    const trade = await prisma.trade.findUnique({
      where: { id: tradeId },
      include: {
        items: {
          include: {
            itemDetails: true,
            price: true
          }
        },
        affiliateTrade: true,
        user: {
          include: {
            appliedAffiliateCode: true
          }
        }
      }
    });
    return trade;
  },


  /**
   * Get trade details for a specific user
   * @param userId - The Roblox ID of the user to get the trade for
   * @returns The trade details if found, otherwise false
   */
  async getUserTrade(userId: string): Promise<any | false> {

    try {
      const user = await userService.getUser(userId);
      const trade = await prisma.trade.findFirst({
        where: {
          userId: user.id,
          status: TradeStatus.IN_PROGRESS
        },
        include: {
          items: {
            include: {
              itemDetails: true
            }
          }
        }
      });

      if (!trade) {
        return {
          roles: user.roles,
          hasTrade: false,
          trade: null
        };
      }

      return {
        roles: user.roles,
        hasTrade: true,
        status: trade.status,
        trade: {
          tradeId: String(trade.id),
          userId: trade.userId,
          items: this.formatTradeItems(trade.items)
        }
      };
    } catch (error) {
      console.error(`Failed to get trade for user ${userId}:`, error);
      return {
        roles: [],
        hasTrade: false,
        trade: null
      };
    }
  },

  /**
   * Format trade items from the TradeItem model into the categorized structure
   * @param tradeItems - Array of trade items including their itemDetails relation
   * @returns Formatted trade items categorized by direction (give/receive)
   */
  formatTradeItems(tradeItems: {
    itemDetails?: { inGameName: string },
    tradeRole: TradeRole,
    quantity: number
  }[]): TradeItems {
    // Create the expected format with giveItems and receiveItems categories
    const result: TradeItems = {
      giveItems: { Weapons: {} },
      receiveItems: { Weapons: {} }
    };

    // Skip processing if no items
    if (!tradeItems?.length) {
      return result;
    }

    // Filter out items with missing details first
    const validItems = tradeItems.filter(item => item.itemDetails?.inGameName);

    // Log any invalid items
    const invalidCount = tradeItems.length - validItems.length;
    if (invalidCount > 0) {
      console.warn(`Skipping ${invalidCount} trade items with missing details`);
    }

    // Process valid items more efficiently
    for (const item of validItems) {
      const { itemDetails, tradeRole, quantity } = item;
      const itemName = itemDetails!.inGameName;

      if (tradeRole === TradeRole.GIVE) {
        result.giveItems.Weapons[itemName] = quantity;
      } else if (tradeRole === TradeRole.RECEIVE) {
        result.receiveItems.Weapons[itemName] = quantity;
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
  updateTradeStatus: async (data: Trade) => {
    try {
      const { tradeId, status, userId, reason } = TradeCompleteSchema.parse(data);

      // Get the trade with its items
      const trade = await tradeService.getTradeById(tradeId);

      if (!trade) {
        throw new Error(`Trade not found: ${tradeId}`);
      }

      // Get the current status of the trade in database
      const siteStatus = trade?.status;

      // Separate items by role
      const giveItems = trade.items.filter((item: any) => item.tradeRole === TradeRole.GIVE);
      const receiveItems = trade.items.filter((item: any) => item.tradeRole === TradeRole.RECEIVE);

      // Format items for inventory updates
      const giveItemsForInventory = giveItems?.map((item: any) => ({
        itemDetailsId: item.itemDetailsId,
        quantity: item.quantity
      })) || [];

      const receiveItemsForInventory = receiveItems?.map((item: any) => ({
        itemDetailsId: item.itemDetailsId,
        quantity: item.quantity
      })) || [];

      // Use a transaction to ensure all operations complete together
      await prisma.$transaction(async (tx) => {
        if (status === TradeStatus.COMPLETED) {
          // Get user and calculate balance changes
          const user = await userService.getUser(userId);

          const givenItemsValue = giveItems?.reduce((total, item) => {
            const itemValue = new Decimal(item.price.buyPrice).times(item.quantity);
            return total.plus(itemValue);
          }, new Decimal(0)) || new Decimal(0);

          const receivedItemsValue = receiveItems?.reduce((total, item) => {
            const itemValue = new Decimal(item.price.sellPrice).times(item.quantity);
            return total.plus(itemValue);
          }, new Decimal(0)) || new Decimal(0);

          // Update user balance using Decimal arithmetic
          const currentBalance = user.siteBalance instanceof Decimal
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
          
          await inventoryService.updateItemAvailability(giveItemsForInventory, false);

          if (siteStatus === TradeStatus.CANCELLED) {
            // If trade was previously cancelled on site but completed in-game:
            // Site already restored quantities for give items, so we need to decrease them again
            await inventoryService.updateItemAvailability(receiveItemsForInventory, true);
          }
          // Otherwise the quantities for give items are already decreased from when trade was created

          // Handle affiliate calculations
          await tradeService.handleAffiliateCalculations(tx, trade, givenItemsValue, receivedItemsValue);
        }
        else if (status === TradeStatus.CANCELLED && siteStatus !== TradeStatus.CANCELLED) {
          // Only restore items if trade wasn't already cancelled
          // Increase the quantities of items that were going to be given (restore availability)
          await inventoryService.updateItemAvailability(receiveItemsForInventory, false);
        }

        // Update the trade status
        await tx.trade.update({
          where: { id: tradeId },
          data: { status, reason }
        });
      });

      return { success: true };
    } catch (error: any) {
      console.error('Trade status update error:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Handle affiliate calculations when a trade is completed
   */
  handleAffiliateCalculations: async (tx: any, trade: any, givenItemsValue: Decimal, receivedItemsValue: Decimal) => {
    try {
      // Only calculate affiliates if user received items (given value > 0)
      if (!trade.user.appliedAffiliateCode || givenItemsValue.isZero()) {
        console.log('ℹ️ No affiliate code applied or no items received - skipping affiliate calculations');
        return;
      }

      // Calculate trade give value (what the user gave to us)
      const tradeGiveValue = givenItemsValue;
      console.log({ tradeGiveValue, receivedItemsValue })
      // Calculate affiliate profit: 10% of absolute difference between trade values
      const tradeReceiveValue = receivedItemsValue;
      const profitBase = tradeReceiveValue.minus(tradeGiveValue).abs();
      const affiliateProfit = profitBase.times(0.1);

      await tx.affiliateTrade.create({
        data: {
          affiliateCodeId: trade.user.appliedAffiliateCode.id,
          tradeId: trade.id,
          userId: trade.userId,
          tradeGiveValue: tradeGiveValue,
          affiliateProfit: affiliateProfit,
        },
      });
      console.log('✅ Affiliate trade created successfully');

    } catch (error) {
      console.error('❌ Error handling affiliate calculations:', error);
      // Don't throw error to prevent trade completion from failing
    }
  },
};

