import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AffiliateProgressResponseDto } from '@bloxswaps/dto';
import { Decimal } from '@bloxswaps/database/generated/client/runtime/library';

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
    try {
      return (
        await this.prisma.user.update({
          where: {
            id: applierUserId,
            appliedAffiliateCodeId: null,
          },
          data: {
            appliedAffiliateCode: {
              connect: { code: code.toLocaleLowerCase() },
            },
          },
          select: {
            appliedAffiliateCode: true,
          },
        })
      ).appliedAffiliateCode;
    } catch {
      throw new BadRequestException(
        'An affiliate code is already applied, or this affiliate code does not exist'
      );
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
      )._sum.tradeGiveValue || Decimal(0); // Set to 0 if no affiliate linked trades have been completed by the user

    return { totalTradeValue };
  }
}
