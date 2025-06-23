import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AffiliateService {
  constructor(private prisma: PrismaService) {}

  async createAffiliateCode(ownerUserId: string, code: string) {
    return await this.prisma.affiliateCode.create({
      data: {
        ownerUserId,
        code,
      },
    });
  }
}
