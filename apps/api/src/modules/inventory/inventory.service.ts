import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { User } from '@bloxswaps/database';

@Injectable()
export class InventoryService {
  constructor(private prisma: PrismaService) {}

  async createInventoryRequest(userId: User['id']) {
    await this.prisma.inventoryRequest.create({
      data: {
        user: {
          connect: {
            id: userId,
          },
        },
      },
    });
  }

  async getUserInventory(userId: User['id']) {
    return await this.prisma.userInventory.findMany({
      where: {
        userId,
      },
      include: {
        itemDetails: {
          include: {
            prices: true,
          },
        },
      },
    });
  }
}
