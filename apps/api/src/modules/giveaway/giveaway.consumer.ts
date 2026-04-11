import { SiteBalanceTransactionReason } from "@bloxswaps/database";
import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import Decimal from "decimal.js";
import { PrismaService } from "../prisma/prisma.service";
import { UserService } from "../user/user.service";
import { GiveawayDrawJob, GiveawayJob } from "./giveaway.types";

@Processor("giveaway")
export class GiveawayConsumer extends WorkerHost {
  private readonly logger = new Logger(GiveawayConsumer.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly userService: UserService,
  ) {
    super();
  }

  /**
   * Process a job from the giveaway job queue.
   */
  async process(job: GiveawayJob): Promise<void> {
    switch (job.name) {
      case "draw":
        return this.processDrawJob(job);
    }
  }

  /**
   * Process a job to draw the winners for a giveaway and credit them the amount of site balance
   * that would allow them to purchase the items won in the giveaway.
   */
  private async processDrawJob(job: GiveawayDrawJob): Promise<void> {
    const { giveawayId } = job.data;

    // Get the giveaway, including current prices for prize items
    const giveaway = await this.prisma.giveaway.findFirst({
      where: { id: giveawayId },
      include: {
        items: {
          include: {
            itemDetails: {
              include: {
                prices: {
                  orderBy: {
                    createdAt: "desc",
                  },
                  take: 1,
                },
              },
            },
          },
        },
      },
    });

    // Fail the job because this could be due to replication lag, we want to retry
    if (!giveaway)
      throw new Error(`Giveaway ${giveawayId} not found. Aborting draw.`);

    // Fail the job because this could be due to clock sync issues, we want to retry
    if (giveaway.endsAt > new Date())
      throw new Error(
        `Giveaway ${giveawayId} has not ended yet. Aborting draw.`,
      );

    const existingWinnersCount = await this.prisma.giveawayWinner.count({
      where: { giveawayId },
    });

    // Don't fail the job, here, just quietly succeed and return for idempotency
    if (existingWinnersCount > 0) {
      this.logger.warn(
        `Giveaway ${giveawayId} already has winners. Aborting draw.`,
      );
      return;
    }

    // Get the winners efficiently using A-Res (Efraimidis and Spirakis)
    const winners: { user_id: string }[] = await this.prisma.$queryRaw`
      SELECT
        gtc.user_id,
        SUM(gt.entries) as total_weight
      FROM giveaway_task_completion gtc
      JOIN giveaway_task gt ON gtc.giveaway_task_id = gt.id
      WHERE gt.giveaway_id = ${giveawayId}
      GROUP BY gtc.user_id
      ORDER BY -LN(RANDOM()) / SUM(gt.entries) ASC
      LIMIT ${giveaway.winnerCount};
    `;

    // For logging
    if (winners.length < giveaway.winnerCount)
      this.logger.warn(
        `Giveaway ${giveawayId} wanted ${giveaway.winnerCount} winners but only had ${winners.length} unique participants.`,
      );

    // No need to fail, this job is complete
    if (winners.length === 0) {
      this.logger.log(
        `Giveaway ${giveawayId} had no participants. Draw complete.`,
      );
      return;
    }

    // Calculate total value of giveaway items at current sell prices
    const totalValue = giveaway.items.reduce((sum, item) => {
      const sellPrice = item.itemDetails.prices[0]?.sellPrice;
      if (!sellPrice) return sum;
      return sum.plus(new Decimal(sellPrice.toString()).times(item.quantity));
    }, new Decimal(0));

    const roundedTotalValue = totalValue.toDecimalPlaces(
      2,
      Decimal.ROUND_HALF_UP,
    );

    // Create winners and credit balances atomically
    await this.prisma.$transaction(async (tx) => {
      await tx.giveawayWinner.createMany({
        data: winners.map((winner) => ({
          giveawayId,
          userId: winner.user_id,
        })),
      });

      for (const winner of winners) {
        await this.userService.incrementUserBalance(
          winner.user_id,
          roundedTotalValue,
          SiteBalanceTransactionReason.GIVEAWAY,
          tx,
        );
      }
    });

    this.logger.log(
      `Successfully drew ${winners.length} winners for Giveaway ${giveawayId}, credited ${roundedTotalValue} each`,
    );
  }
}
