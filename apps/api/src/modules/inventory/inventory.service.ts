import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { InventoryRequestBotResponseDto } from '@bloxswaps/dto';
import { User } from '@bloxswaps/database';

@Injectable()
export class InventoryService {
  constructor(private prisma: PrismaService) {}

  async createInventoryRequest(userId: User['id']) {
    const oldRequest = await this.prisma.inventoryRequest.findFirst({
      where: {
        userId,
        completedAt: null,
      },
    });

    const bot = await this.prisma.bot.findFirstOrThrow();

    if (oldRequest) return new InventoryRequestBotResponseDto(oldRequest, bot);

    const newRequest = await this.prisma.inventoryRequest.create({
      data: {
        user: {
          connect: {
            id: userId,
          },
        },
      },
    });

    return new InventoryRequestBotResponseDto(newRequest, bot);
  }

  async getUserInventory(userId: User['id']) {
    const userInventories = await this.prisma.userInventory.findMany({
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

    return userInventories.map(({ quantity: userQuantity, itemDetails }) => ({
      userQuantity,
      ...itemDetails,
    }));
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
      throw new NotFoundException('Active inventory request does not exist');
    }
  }
}
