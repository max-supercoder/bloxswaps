import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AffiliateProgressResponseDto, AffiliateStatsResponseDto } from '@bloxswaps/dto';
import { Decimal } from 'decimal.js';

@Injectable()
export class AffiliateService {
  constructor(private prisma: PrismaService) {}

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
      throw new BadRequestException('This code is taken, or you already have an affiliate code');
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

    if (!affiliateCode) throw new BadRequestException('Affiliate code does not exist');
    if (affiliateCode.ownerUserId == applierUserId)
      throw new BadRequestException('Cannot apply own affiliate code');

    try {
      return (
        await this.prisma.user.update({
          where: {
            id: applierUserId,
            appliedAffiliateCodeId: null,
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
    } catch {
      throw new BadRequestException('An affiliate code is already applied');
    }
  }

  /**
   * Get the progress (total trade give value) that a user has traded with an affiliate code applied
   */
  async getAffiliateProgress(userId: string): Promise<AffiliateProgressResponseDto> {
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

  async getTotalUnclaimedProfit(userId: string): Promise<Decimal> {
    return (
      (
        await this.prisma.affiliateTrade.aggregate({
          _sum: {
            affiliateProfit: true,
          },
          where: {
            affiliateCode: { ownerUserId: userId },
            claimed: false,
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
    const totalUnclaimedProfit = await this.getTotalUnclaimedProfit(userId);
    await this.prisma.$transaction([
      this.prisma.affiliateTrade.updateMany({
        where: { affiliateCode: { ownerUserId: userId }, claimed: false },
        data: { claimed: true },
      }),
      this.prisma.user.update({
        where: { id: userId },
        data: { siteBalance: { increment: totalUnclaimedProfit } },
      }),
    ]);
    return await this.getAffiliateStats(userId);
  }
}
