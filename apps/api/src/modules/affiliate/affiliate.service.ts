import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AffiliateService {
  constructor(private prisma: PrismaService) {}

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

  async applyAffiliateCode(applierUserId: string, code: string) {
    try {
      return await this.prisma.user.update({
        where: {
          id: applierUserId,
        },
        data: {
          appliedAffiliateCode: {
            connect: { code: code.toLocaleLowerCase() },
          },
        },
      });
    } catch {
      throw new BadRequestException('This affiliate code does not exist');
    }
  }
}
