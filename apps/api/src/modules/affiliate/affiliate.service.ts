import {
  Prisma,
  PrismaClient,
  SiteBalanceTransactionReason,
} from "@bloxswaps/database";
import {
  AffiliateProgressResponseDto,
  AffiliateStatsResponseDto,
} from "@bloxswaps/dto";
import { PrismaService, PubSubService } from "@bloxswaps/nest";
import { BadRequestException, Injectable } from "@nestjs/common";
import Decimal from "decimal.js";

@Injectable()
export class AffiliateService {
  constructor(
    private prisma: PrismaService,
    private readonly pubSub: PubSubService,
  ) {}

  async getOwnedAffiliateCode(ownerUserId: string) {
    return await this.prisma.affiliateCode.findFirst({
      where: {
        ownerUserId,
      },
    });
  }

  async createAffiliateCode(ownerUserId: string, code: string) {
    try {
      return await this.prisma.affiliateCode.create({
        data: {
          ownerUserId,
          code: code.toLowerCase(),
        },
      });
    } catch {
      throw new BadRequestException(
        "This code is taken, or you already have an affiliate code",
      );
    }
  }

  async getAppliedAffiliateCode(appliedUserId: string) {
    return (
      await this.prisma.user.findUniqueOrThrow({
        // Because if this fails the user does not exist,
        where: {
          id: appliedUserId,
        },
        select: {
          appliedAffiliateCode: true,
        },
      })
    ).appliedAffiliateCode; // This still allows a null code to be returned
  }

  async applyAffiliateCode(applierUserId: string, code: string) {
    const affiliateCode = await this.prisma.affiliateCode.findFirst({
      where: { code: code.toLocaleLowerCase() },
    });

    if (!affiliateCode)
      throw new BadRequestException("Affiliate code does not exist");
    if (affiliateCode.ownerUserId === applierUserId)
      throw new BadRequestException("Cannot apply own affiliate code");

    return (
      await this.prisma.user.update({
        where: {
          id: applierUserId,
        },
        data: {
          appliedAffiliateCode: {
            connect: {
              id: affiliateCode.id,
            },
          },
        },
        select: {
          appliedAffiliateCode: true,
        },
      })
    ).appliedAffiliateCode;
  }

  /**
   * Get the progress (total trade give value) that a user has traded with an affiliate code applied
   */
  async getAffiliateProgress(
    userId: string,
  ): Promise<AffiliateProgressResponseDto> {
    const totalTradeValue =
      (
        await this.prisma.affiliateTrade.aggregate({
          _sum: {
            tradeGiveValue: true,
          },
          where: {
            userId,
          },
        })
      )._sum.tradeGiveValue || new Decimal(0); // Set to 0 if no affiliate linked trades have been completed by the user

    return { totalTradeValue };
  }

  async getTotalUnclaimedProfit(
    userId: string,
    tx: PrismaClient | Prisma.TransactionClient = this.prisma,
    cutoffDate?: Date,
  ): Promise<Decimal> {
    return (
      (
        await tx.affiliateTrade.aggregate({
          _sum: {
            affiliateProfit: true,
          },
          where: {
            affiliateCode: { ownerUserId: userId },
            claimed: false,
            createdAt: cutoffDate ? { lte: cutoffDate } : undefined,
          },
        })
      )._sum.affiliateProfit || new Decimal(0)
    );
  }

  async getAffiliateStats(userId: string): Promise<AffiliateStatsResponseDto> {
    const [
      {
        _sum: { affiliateProfit: totalProfit },
        _count: totalTrades,
      },
      totalUnclaimedProfit,
    ] = await Promise.all([
      this.prisma.affiliateTrade.aggregate({
        _sum: {
          affiliateProfit: true,
        },
        _count: true,
        where: { affiliateCode: { ownerUserId: userId } },
      }),
      this.getTotalUnclaimedProfit(userId),
    ]);

    return {
      totalTrades,
      totalProfit: totalProfit || new Decimal(0),
      totalUnclaimedProfit,
    };
  }

  async claimAffiliateProfit(userId: string) {
    const endingSiteBalance = await this.prisma.$transaction(async (tx) => {
      // Add a cutoff date / time to avoid race conditions in which an affiliate trade completes
      // while we are claiming from all trades. Means we don't have to store the IDs of all trades we wish to claim
      // affiliate profits from while meaning that if new affiliate trades are created while executing a claim they aren't claimed.
      const cutoffDate = new Date();
      const totalUnclaimedProfit = await this.getTotalUnclaimedProfit(
        userId,
        tx,
        cutoffDate,
      );

      if (totalUnclaimedProfit.equals(0)) return null;

      // Can't parallelise these queries because prisma just queues them anyway in a manual transaction
      const batchResult = await tx.affiliateTrade.updateMany({
        where: {
          affiliateCode: { ownerUserId: userId },
          claimed: false,
          createdAt: { lte: cutoffDate },
        },
        data: { claimed: true },
      });

      // If we didn't update any affiliate trades some other call to this claim endpoint has made, so don't do anything
      // further to prevent users from double claiming affiliate profits by doing multiple requests in a short period of time
      if (batchResult.count === 0) return null;

      const { siteBalance: endingSiteBalance } = await tx.user.update({
        where: { id: userId },
        data: { siteBalance: { increment: totalUnclaimedProfit } },
      });

      await tx.siteBalanceTransaction.create({
        data: {
          userId,
          amount: totalUnclaimedProfit,
          startingSiteBalance: endingSiteBalance.minus(totalUnclaimedProfit),
          endingSiteBalance,
          reason: SiteBalanceTransactionReason.AFFILIATE,
        },
      });

      return endingSiteBalance;
    });

    // Publish post-commit so a rolled-back balance is never announced.
    if (endingSiteBalance)
      await this.pubSub.publish("balance:update", {
        userId,
        siteBalance: endingSiteBalance.toString(),
      });

    return await this.getAffiliateStats(userId);
  }
}
