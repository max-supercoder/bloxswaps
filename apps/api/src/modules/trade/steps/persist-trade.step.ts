import { Prisma } from "@bloxswaps/database";
import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { RedisService } from "../../redis/redis.service";
import { TradeStep } from "../trade.step";
import {
  CreatedTrade,
  PersistTradeInput,
  SuccessfulRedisAllocationResult,
  TradeStepContext,
} from "../trade.types";

@Injectable()
export class PersistTradeStep extends TradeStep<
  PersistTradeInput,
  PersistTradeInput & { trade: CreatedTrade }
> {
  private readonly logger = new Logger(PersistTradeStep.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {
    super();
  }

  async execute(
    input: PersistTradeInput,
    { session }: TradeStepContext,
  ): Promise<PersistTradeInput & { trade: CreatedTrade }> {
    const { allocation, values, items } = input;

    // For O(1) access
    const priceIdByItemDetailsId = new Map(
      items.map((i) => [i.itemDetailsId, i.itemDetails.prices[0].id]),
    );
    // Create the bot trade prisma creation args from our redis allocation
    const botTrades = this.buildBotTradeCreates(
      allocation,
      priceIdByItemDetailsId,
    );

    // Try and write to the DB
    try {
      const trade = await this.prisma.trade.create({
        data: {
          user: { connect: { id: session.user.id } },
          userItemsValue: values.userItemsValue,
          appItemsValue: values.appItemsValue,
          netValue: values.netValue,
          botTrades: { create: botTrades },
        },
        include: {
          botTrades: {
            include: { items: { include: { price: true } }, bot: true },
          },
        },
      });

      return { ...input, trade };
    } catch (error) {
      // If the write, fails we need to undo the allocation that we already committed in Redis to free up items for other users
      try {
        await this.redis.client.deallocateTrade(allocation);
      } catch (deallocateError) {
        this.logger.error("Redis trade deallocation failed", {
          deallocateError,
          original: error,
        });
      }
      throw error;
    }
  }

  private buildBotTradeCreates(
    allocation: SuccessfulRedisAllocationResult["allocation"],
    priceIdByItemDetailsId: Map<string, number>,
  ): Prisma.BotTradeCreateWithoutTradeInput[] {
    return Object.entries(allocation).map(([botId, botAllocation]) => ({
      executionOrder: botAllocation.executionOrder,
      bot: { connect: { id: botId } },
      items: {
        create: botAllocation.items.map((item) => ({
          quantity: item.quantity,
          tradeRole: item.tradeRole,
          itemDetails: { connect: { id: item.itemDetailsId } },
          price: {
            connect: {
              // We know prices exist because of previous steps verifying that price has to exist for every item
              id: priceIdByItemDetailsId.get(item.itemDetailsId),
            },
          },
        })),
      },
    }));
  }
}
