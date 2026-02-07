import { ItemDetails } from '@bloxswaps/database';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ItemService {
  constructor(private prisma: PrismaService) {}

  async getItemsWithPrices() {
    return await this.prisma.itemDetails.findMany({
      where: {
        prices: {
          some: {},
        },
      },
      include: {
        prices: {
          orderBy: {
            createdAt: 'desc',
          },
          take: 1,
        },
      },
    });
  }

  async getItemsWithPricesByIds(itemIds: ItemDetails['id'][]) {
    return await this.prisma.itemDetails.findMany({
      where: {
        id: {
          in: itemIds,
        },
      },
      include: {
        prices: {
          orderBy: {
            createdAt: 'desc',
          },
          take: 1,
        },
      },
    });
  }
}
