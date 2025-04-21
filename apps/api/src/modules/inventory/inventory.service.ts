import { Injectable, NotFoundException } from '@nestjs/common';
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

  async getActiveInventoryRequest(userId: User['id']) {
    try {
      // Get the newest request for the user which has not yet been completed
      return await this.prisma.inventoryRequest.findFirstOrThrow({
        where: {
          userId,
          completedAt: null,
        },
        orderBy: {
          createdAt: 'desc', // Not strictly necessary but for safety
        },
      });
    } catch (e) {
      return new NotFoundException('Active inventory request does not exist');
    }
  }
}
