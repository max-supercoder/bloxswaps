import { User } from '@bloxswaps/database';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { InventoryItemDetailsResponseDto, InventoryRequestResponseDto } from '@bloxswaps/dto';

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

    if (oldRequest) return new InventoryRequestResponseDto(oldRequest, bot);

    const newRequest = await this.prisma.inventoryRequest.create({
      data: {
        user: {
          connect: {
            id: userId,
          },
        },
      },
    });

    return new InventoryRequestResponseDto(newRequest, bot);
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
}
