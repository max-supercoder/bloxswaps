import { User } from '@bloxswaps/database';
import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { InventoryItemDetailsDto, InventoryItemDto, InventoryItemPriceDto } from './dto/inventory-item.dto';

@Injectable()
export class InventoryService {
  constructor(private prisma: PrismaService) {}

  /**
   * Get the site inventory
   */
  async getSiteInventory(): Promise<InventoryItemDto[]> {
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

    // Use DTO constructors for mapping and filter out items with zero prices
    return inventory
      .filter(item => {
        // Check if the item has prices and they're not both zero
        return item.itemDetails.prices.length > 0 && 
          !(Number(item.itemDetails.prices[0].buyPrice) === 0 && 
            Number(item.itemDetails.prices[0].sellPrice) === 0);
      })
      .map((item) => new InventoryItemDto({
        id: String(item.id),
        quantity: item.quantity,
        itemDetails: new InventoryItemDetailsDto({
          id: String(item.itemDetails.id),
          image: item.itemDetails.image,
          displayName: item.itemDetails.displayName,
          chroma: item.itemDetails.chroma,
          type: item.itemDetails.type,
          rarity: item.itemDetails.chroma ? "CHROMA" : item.itemDetails.rarity,
          availableQuantity: item.itemDetails.availableQuantity,
          stockLimit: item.itemDetails.stockLimit,
          prices: item.itemDetails.prices.length > 0
            ? item.itemDetails.prices.map(price => new InventoryItemPriceDto({
                buyPrice: Number(price.buyPrice),
                sellPrice: Number(price.sellPrice),
                marketPrice: Number(price.marketPrice)
              }))
            : [new InventoryItemPriceDto({ buyPrice: 0, sellPrice: 0, marketPrice: 0 })]
        })
      }));
  }

  /**
   * Get a user's inventory
   */
  async getUserInventory(userId: User['id']): Promise<InventoryItemDto[]> {
    try {
      const inventory = await this.prisma.userInventory.findMany({
        where: {
          userId, item: {
            prices: {
              
        }} },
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

      // Use DTO constructors for mapping and filter out items with zero prices
      return inventory
        .filter(item => {
          // Check if the item has prices and they're not both zero
          return item.item.prices.length > 0 && 
            !(Number(item.item.prices[0].buyPrice) === 0 && 
              Number(item.item.prices[0].sellPrice) === 0);
        })
        .map((item) => new InventoryItemDto({
          id: item.id,
          quantity: item.quantity,
          itemDetails: new InventoryItemDetailsDto({
            id: item.item.id,
            image: item.item.image,
            displayName: item.item.displayName,
            chroma: item.item.chroma,
            type: item.item.type,
            rarity: item.item.chroma ? "CHROMA" : item.item.rarity,
            availableQuantity: item.item.availableQuantity,
            stockLimit: item.item.stockLimit,
            prices: item.item.prices.length > 0
              ? item.item.prices.map(price => new InventoryItemPriceDto({
                  buyPrice: Number(price.buyPrice),
                  sellPrice: Number(price.sellPrice),
                  marketPrice: Number(price.marketPrice)
                }))
              : [new InventoryItemPriceDto({ buyPrice: 0, sellPrice: 0, marketPrice: 0 })]
          })
        }));
    } catch (e) {
      throw new BadRequestException('Could not get user inventory');
    }
  }

  /**
   * Make an inventory request to fetch a user's inventory
   */
  async makeInventoryRequest(userId: User['id']): Promise<{ success: boolean }> {
    if (await this.prisma.inventoryRequest.findFirst({ where: { userId, completedAt: null } })) {
      throw new BadRequestException('You already have a pending inventory request.');
    }

     await this.prisma.inventoryRequest.create({
      data: {
        userId,
      },
    });
    return { success: true };
  }
} 