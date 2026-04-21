import {
  BotTradeStatus,
  type Prisma,
  SiteBalanceTransactionReason,
  TradeCancelReason,
  TradeRole,
  TradeStatus,
} from "@bloxswaps/database";
import { forwardRef, Inject, Injectable, Logger } from "@nestjs/common";
import { Decimal } from "decimal.js";
import { sendDiscordNotification } from "../../common/utils/discord-notification";
import {
  AFFILIATE_COMMISSION_RATE,
  PROGRESS_GOALS,
} from "../../constants/trade.constants";
import { TRADE_INTEGRITY_WEBHOOK } from "../../constants/webhook.constants";
import { InventoryService } from "../inventory/inventory.service";
import { PrismaService } from "../prisma/prisma.service";
import { PubSubService } from "../pubsub/pubsub.service";
import type {
  BotTradeWithAllRelations,
  TradeCompleteData,
  TradeWithAllRelations,
} from "./trade.types";

@Injectable()
export class TradeService {
  private readonly logger = new Logger(TradeService.name);
  private readonly inventoryService: InventoryService;

  private readonly tradeStatusLocks = new Map<string, Promise<void>>();

  private readonly tradeInclude = {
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

  private readonly botTradeInclude = {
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

  constructor(
    private readonly prisma: PrismaService,
    private readonly pubSub: PubSubService,
    @Inject(forwardRef(() => InventoryService))
    inventoryService: InventoryService,
  ) {
    this.inventoryService = inventoryService;
  }

  private async acquireTradeLock(tradeId: string): Promise<() => void> {
    let release: (() => void) | undefined;
    const prev = this.tradeStatusLocks.get(tradeId) || Promise.resolve();
    const lock = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.tradeStatusLocks.set(
      tradeId,
      prev.then(() => lock),
    );
    return prev.then(() => {
      if (!release) {
        throw new Error(
          `Trade lock release callback was not initialized for ${tradeId}`,
        );
      }

      return release;
    });
  }

  private resolveTradeStatusReason(
    currentReason: TradeCancelReason | null | undefined,
    nextStatus: TradeStatus,
    nextReason?: TradeCancelReason,
  ): TradeCancelReason | undefined {
    if (
      nextStatus !== TradeStatus.CANCELLED &&
      nextStatus !== TradeStatus.PARTIALLY_COMPLETED
    )
      return nextReason;
    if (!nextReason) return currentReason ?? undefined;
    if (nextReason === TradeCancelReason.DECLINED_IN_GAME)
      return currentReason ?? nextReason;
    return nextReason;
  }

  /**
   * Mark current bot's trade as completed; if all botTrades completed, complete parent trade
   */
  async completeBotTrade(botTradeId: number, botId: string) {
    const { shouldCompleteParent, parentTradeId, botTradePromoted } =
      await this.prisma.$transaction(async (tx) => {
        // Load items for this botTrade
        const botTrade = await tx.botTrade.findFirst({
          where: { id: botTradeId, botId },
          include: { items: { include: { price: true } }, trade: true },
        });

        if (!botTrade) {
          throw new Error(
            `Bot trade not found for bot ${botId} and bot trade id ${botTradeId}`,
          );
        }

        const parent = botTrade.trade;

        // transition the botTrade status to COMPLETED
        const updated = await tx.botTrade.updateMany({
          where: { id: botTrade.id, status: { not: BotTradeStatus.COMPLETED } },
          data: { status: BotTradeStatus.COMPLETED },
        });

        // Check if all botTrades are completed
        const incompleteBotTradesCount = await tx.botTrade.count({
          where: {
            tradeId: parent.id,
            status: { not: BotTradeStatus.COMPLETED },
          },
        });

        // only settle user balance if this botTrade was actually updated
        if (updated.count > 0) {
          // settle user balance
          const givenItemsValue = botTrade.items
            .filter((i) => i.tradeRole === TradeRole.USER)
            .reduce(
              (acc, i) =>
                acc.plus(new Decimal(i.price.buyPrice).times(i.quantity)),
              new Decimal(0),
            );
          const receivedItemsValue = botTrade.items
            .filter((i) => i.tradeRole === TradeRole.APP)
            .reduce(
              (acc, i) =>
                acc.plus(new Decimal(i.price.sellPrice).times(i.quantity)),
              new Decimal(0),
            );

          const net = givenItemsValue
            .minus(receivedItemsValue)
            .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

          this.logger.log(
            `Net value for bot trade ${botTrade.id}: ${net.toString()}`,
          );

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

        return {
          shouldCompleteParent: incompleteBotTradesCount === 0,
          parentTradeId: parent.id,
          // False on duplicate trade_completed (status guard matched 0 rows).
          botTradePromoted: updated.count > 0,
        };
      });

    // Skip side-effects on duplicate events — settleTradeItemQuantitiesOnComplete is not idempotent.
    if (!botTradePromoted) return { success: true };

    if (shouldCompleteParent) {
      await this.updateTradeStatus({
        id: parentTradeId,
        status: TradeStatus.COMPLETED,
      });
    } else {
      // Recovery (CANCELLED parent + late completion): promote only if still
      // CANCELLED so we never demote a parent that's already COMPLETED or PARTIALLY_COMPLETED.
      await this.prisma.trade.updateMany({
        where: { id: parentTradeId, status: TradeStatus.CANCELLED },
        data: { status: TradeStatus.PARTIALLY_COMPLETED },
      });
    }

    this.inventoryService
      .settleTradeItemQuantitiesOnComplete(botTradeId)
      .catch((error: unknown) => {
        this.logger.error(
          `Failed to revalidate trade item quantities after trade`,
          {
            botId,
            tradeId: botTradeId,
            error,
          },
        );
        sendDiscordNotification(
          [
            `**WARNING: Inventory Quantity Settlement Failed**`,
            `- **Bot ID:** ${botId}`,
            `- **Bot Trade ID:** ${botTradeId}`,
            `- **Parent Trade ID:** ${parentTradeId}`,
            `- **Error:** ${error instanceof Error ? error.message : String(error)}`,
          ].join("\n"),
          TRADE_INTEGRITY_WEBHOOK,
        );
      });

    return { success: true };
  }

  /**
   * Cancel the parent trade and mark all children botTrades as CANCELLED
   */
  async cancelEntireTrade(tradeId: string, cancelReason?: TradeCancelReason) {
    const { itemsToPublish, cancelledCount } = await this.prisma.$transaction(
      async (tx) => {
        const cancelledBotTrades = await tx.botTrade.updateManyAndReturn({
          where: { tradeId, status: BotTradeStatus.IN_PROGRESS },
          data: { status: BotTradeStatus.CANCELLED },
        });

        const updatedItems: {
          itemDetailsId: string;
          availableQuantity: number;
        }[] = [];
        for (const botTrade of cancelledBotTrades) {
          const released = await this.inventoryService.releaseReservedItems(
            tx,
            botTrade.id,
          );
          updatedItems.push(...released);
        }
        return {
          itemsToPublish: updatedItems,
          cancelledCount: cancelledBotTrades.length,
        };
      },
    );

    // Nothing was cancelled — trade already completed or was already cancelled
    if (cancelledCount === 0) return { success: true, cancelledCount: 0 };

    // Publish updated quantities after transaction commits
    await Promise.all(
      itemsToPublish.map((item) => this.pubSub.publish("item:quantity", item)),
    );

    // if some were completed, we need to update the trade status to PARTIALLY_COMPLETED
    const completedCount = await this.prisma.botTrade.count({
      where: { tradeId, status: BotTradeStatus.COMPLETED },
    });

    await this.updateTradeStatus({
      id: tradeId,
      status:
        completedCount > 0
          ? TradeStatus.PARTIALLY_COMPLETED
          : TradeStatus.CANCELLED,
      cancelReason,
    });

    return { success: true, cancelledCount };
  }

  /**
   * Get a parent trade by id
   * @param tradeId Trade ID
   * @param inProgressOnly Only return if status is IN_PROGRESS
   */
  async getTradeById(
    tradeId: string,
    inProgressOnly = false,
  ): Promise<TradeWithAllRelations | null> {
    if (inProgressOnly) {
      const trade = await this.prisma.trade.findFirst({
        where: { id: tradeId, status: TradeStatus.IN_PROGRESS },
        include: this.tradeInclude,
      });
      return trade;
    }
    const trade = await this.prisma.trade.findUnique({
      where: { id: tradeId },
      include: this.tradeInclude,
    });
    return trade;
  }

  /**
   * Get a bot trade by id
   * @param botTradeId Bot trade ID
   * @param inProgressOnly Only return if status is IN_PROGRESS
   */
  async getBotTradeById(
    botTradeId: number,
    inProgressOnly = false,
  ): Promise<BotTradeWithAllRelations | null> {
    if (inProgressOnly) {
      const botTrade = await this.prisma.botTrade.findFirst({
        where: { id: botTradeId, status: BotTradeStatus.IN_PROGRESS },
        include: this.botTradeInclude,
      });
      return botTrade;
    }
    const botTrade = await this.prisma.botTrade.findUnique({
      where: { id: botTradeId },
      include: this.botTradeInclude,
    });
    return botTrade;
  }

  /**
   * Find non-completed bot trades for a given bot and roblox user.
   * Returns all candidates (IN_PROGRESS and CANCELLED) so the caller
   * can decide whether identity is unambiguous before recovering.
   */
  async getBotTradesByUser(
    botId: string,
    robloxUserId: string,
  ): Promise<BotTradeWithAllRelations[]> {
    return this.prisma.botTrade.findMany({
      where: {
        botId,
        status: { not: BotTradeStatus.COMPLETED },
        trade: { user: { robloxUserId } },
      },
      include: this.botTradeInclude,
      orderBy: { id: "desc" },
    });
  }

  /**
   * Get roblox user IDs that have active (IN_PROGRESS) bot trades for a specific bot
   */
  async getActiveTradeUserIds(botId: string): Promise<Set<number>> {
    const botTrades = await this.prisma.botTrade.findMany({
      where: {
        botId,
        status: { not: BotTradeStatus.COMPLETED },
        trade: { status: TradeStatus.IN_PROGRESS },
      },
      select: {
        trade: { select: { user: { select: { robloxUserId: true } } } },
      },
    });
    return new Set(botTrades.map((bt) => Number(bt.trade.user.robloxUserId)));
  }

  /**
   * Get trade details for a specific user
   * @param robloxUsername - The Roblox username of the user to get the trade for
   * @returns The trade with all relations if found, otherwise null
   */
  async getUserTrade(
    robloxUsername: string,
  ): Promise<TradeWithAllRelations | null> {
    try {
      const trade = await this.prisma.trade.findFirst({
        where: {
          user: {
            robloxUsername: {
              equals: robloxUsername,
            },
          },
          status: TradeStatus.IN_PROGRESS,
        },
        include: this.tradeInclude,
      });

      return trade;
    } catch (error) {
      this.logger.error(
        `Failed to get trade for user ${robloxUsername}:`,
        error,
      );
      return null;
    }
  }

  /**
   * Update the status of a parent trade
   * @param data The trade data
   */
  async updateTradeStatus(data: TradeCompleteData) {
    const { id, status, cancelReason } = data;
    const releaseLock = await this.acquireTradeLock(id);
    try {
      // Get the trade with its items
      const trade = await this.getTradeById(id);

      if (!trade) {
        throw new Error(`Trade not found: ${id}`);
      }

      // Separate items by role (flatten across bot trades)
      const flatItems = trade.botTrades.flatMap((bt) => bt.items);
      const userItems = flatItems.filter(
        (item) => item.tradeRole === TradeRole.USER,
      );
      const resolvedReason = this.resolveTradeStatusReason(
        trade.cancelReason,
        status,
        cancelReason,
      );

      await this.prisma.trade.update({
        where: { id },
        data: { status, cancelReason: resolvedReason },
      });

      if (trade.user.appliedAffiliateCode && status === TradeStatus.COMPLETED) {
        await this.prisma.$transaction(async (tx) => {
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
              const itemValue = new Decimal(item.price.buyPrice).times(
                item.quantity,
              );
              return total.plus(itemValue);
            }, new Decimal(0)) || new Decimal(0);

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

            const newTotalTradeValue =
              previousTotalTradeValue.plus(givenItemsValue);

            for (const goal of PROGRESS_GOALS) {
              if (
                previousTotalTradeValue.lessThan(goal.amount) &&
                newTotalTradeValue.greaterThanOrEqualTo(goal.amount)
              ) {
                const { siteBalance: endingSiteBalance } = await tx.user.update(
                  {
                    where: { id: user.id },
                    data: {
                      siteBalance: {
                        increment: goal.reward,
                      },
                    },
                  },
                );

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

                this.logger.log(
                  `User ${user.id} reached milestone of ${goal.amount} and earned a bonus of ${goal.reward}`,
                );
              }
            }
          }

          await this.handleAffiliateCalculations(
            tx,
            trade,
            totalProfit,
            givenItemsValue,
          );

          // Update the trade status
          await tx.trade.update({
            where: { id },
            data: { status, cancelReason: resolvedReason },
          });
        });
      }

      return { success: true };
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      this.logger.error("Trade status update error:", error);
      sendDiscordNotification(
        [
          `**CRITICAL: updateTradeStatus Failed**`,
          `- **Trade ID:** ${id}`,
          `- **Target Status:** ${status}`,
          `- **Cancel Reason:** ${cancelReason ?? "none"}`,
          `- **Error:** ${errorMessage}`,
        ].join("\n"),
        TRADE_INTEGRITY_WEBHOOK,
      );
      return { success: false, error: errorMessage };
    } finally {
      releaseLock();
      this.tradeStatusLocks.delete(id);
    }
  }

  /**
   * Handle affiliate calculations when a trade is completed
   */
  async handleAffiliateCalculations(
    tx: Prisma.TransactionClient,
    trade: TradeWithAllRelations,
    totalProfit: Decimal,
    givenItemsValue: Decimal,
  ) {
    this.logger.log(
      `[handleAffiliateCalculations] Starting affiliate calculations for trade ${trade.id}`,
    );

    try {
      // Only calculate affiliates if user has an affiliate code and given value > 0
      if (!trade.user.appliedAffiliateCode) {
        this.logger.log(
          `[handleAffiliateCalculations] Skipping affiliate calculations for trade ${trade.id}: No affiliate code applied`,
        );
        return;
      }

      // Calculate affiliate profit as percentage of total profit from given items
      const affiliateProfit = totalProfit
        .times(AFFILIATE_COMMISSION_RATE)
        .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

      this.logger.log(
        `[handleAffiliateCalculations] Calculated affiliate values for trade ${trade.id}: affiliateProfit=${affiliateProfit.toString()}`,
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

      this.logger.log(
        `[handleAffiliateCalculations] Successfully created affiliate trade ${affiliateTradeResult.id} for trade ${trade.id}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `[handleAffiliateCalculations] Error handling affiliate calculations for trade ${trade.id}:`,
        error instanceof Error ? error.message : error,
      );
      // Don't throw error to prevent trade completion from failing
    }
  }
}
