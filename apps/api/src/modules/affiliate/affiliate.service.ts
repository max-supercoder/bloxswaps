import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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
      throw new BadRequestException('This affiliate code does not exist');
    }
  }

  async clearAppliedAffiliateCode(appliedUserId: string) {
    return (
      await this.prisma.user.update({
        where: {
          id: appliedUserId,
        },
        data: {
          appliedAffiliateCode: {
            disconnect: true,
          },
        },
        select: {
          appliedAffiliateCode: true,
        },
      })
    ).appliedAffiliateCode;
  }
}
