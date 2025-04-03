import { User } from '@bloxswaps/database';
import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class InventoryService {
  constructor(private prisma: PrismaService) {}

  /**
   * Get the site inventory
   */
  async getSiteInventory() {
    const inventory = await this.prisma.botInventory.findMany({
      select: {
        id: true,
        quantity: true,
        itemDetails: {
          select: {
            id: true,
            image: true,
            displayName: true,
            chroma: true,
            prices: {
              select: {
                buyPrice: true,
                sellPrice: true,
                marketPrice: true,
              },
              orderBy: {
                createdAt: 'desc'
              },
              take: 1
            },
            type: true,
            rarity: true,
            availableQuantity: true,
            stockLimit: true,
          },
        },
      },
    });

    // Transform Decimal values to numbers
    return inventory.map(item => ({
      ...item,
      itemDetails: {
        ...item.itemDetails,
        rarity: item.itemDetails.chroma ? "CHROMA" : item.itemDetails.rarity,
        prices: item.itemDetails.prices.length > 0 ? item.itemDetails.prices.map(price => ({
          buyPrice: Number(price.buyPrice),
          sellPrice: Number(price.sellPrice),
          marketPrice: Number(price.marketPrice)
        })) : [{
          buyPrice: 0,
          sellPrice: 0,
          marketPrice: 0
        }]
      }
    }));
  }

  /**
   * Get a user's inventory
   */
  async getUserInventory(userId: User['id']) {
    try {
      const inventory = await this.prisma.userInventory.findMany({
        where: { userId },
        select: { 
          id: true,
          quantity: true,
          item: {
            select: {
              id: true,
              image: true,
              rarity: true,
              displayName: true,
              chroma: true,
              type: true,
              availableQuantity: true,
              stockLimit: true,
              prices: {
                select: {
                  buyPrice: true,
                  sellPrice: true,
                  marketPrice: true,
                },
                orderBy: {
                  createdAt: 'desc',
                },
                take: 1,
              },
            },
          },
        },
      });

      return inventory.map((item) => ({
        id: item.id,
        quantity: item.quantity,
        itemDetails: {
          id: item.item.id,
          image: item.item.image,
          displayName: item.item.displayName,
          chroma: item.item.chroma,
          type: item.item.type,
          rarity: item.item.chroma ? "CHROMA" : item.item.rarity,
          availableQuantity: item.item.availableQuantity,
          stockLimit: item.item.stockLimit,
          prices: item.item.prices.length > 0 ? item.item.prices.map(price => ({
            buyPrice: Number(price.buyPrice),
            sellPrice: Number(price.sellPrice),
            marketPrice: Number(price.marketPrice)
          })) : [{
            buyPrice: 0,
            sellPrice: 0,
            marketPrice: 0
          }]
        }
      }));
    } catch (e) {
      throw new BadRequestException('Could not get user inventory');
    }
  }

  /**
   * Make an inventory request to fetch a user's inventory
   */
  async makeInventoryRequest(userId: User['id'],) {
    if (await this.prisma.inventoryRequest.findFirst({ where: { userId, completedAt: null } })) {
      throw new BadRequestException('You already have a pending inventory request.');
    }

    const request = await this.prisma.inventoryRequest.create({
      data: {
        userId,
      },
    });

    return !!request;
  }
} 