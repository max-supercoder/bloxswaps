import { Injectable, InternalServerErrorException } from '@nestjs/common';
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
      throw new InternalServerErrorException(
        'This code is taken, or you already have an affiliate code'
      );
    }
  }
}
