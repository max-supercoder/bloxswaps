import {
  type BotTrade,
  BotTradeStatus,
  type ItemDetails,
  ItemRarity,
  type Prisma,
  TradeRole,
  TradeStatus,
} from "@bloxswaps/database";
import { ItemQuantityMessage } from "@bloxswaps/pubsub";
import { Injectable, Logger } from "@nestjs/common";
import type { z } from "zod";
import {
  INVENTORY_BATCH_SIZE,
  INVENTORY_DETAILS_BATCH_SIZE,
} from "../../constants/trade.constants";
import {
  BotInventorySchema,
  ItemDetailsSchema,
  ItemsMapSchema,
} from "../../schemas";
import { PrismaService } from "../prisma/prisma.service";
import { PubSubService } from "../pubsub/pubsub.service";
import { ThumbnailService } from "../social/thumbnail.service";
import type { IncomingItemDetails } from "../websocket/schemas/inventory";
import { QuantityCalculatorService } from "./quantity-calculator.service";

// Helper types
type ReceivedItem = {
  quantity: number;
  type: string;
  inGameName: string;
};

@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly pubSub: PubSubService,
    private readonly quantityCalculator: QuantityCalculatorService,
    private readonly thumbnailService: ThumbnailService,
  ) {}

  /**
   * Creates a composite key for uniquely identifying items (inGameName + type)
   */
  private createItemKey(inGameName: string, type: string): string {
    return `${inGameName}:${type}`;
  }

  /**
   * Builds a map of current inventory items using composite keys
   */
  private buildCurrentItemsMap(
    currentBotItems: Array<{
      id: number;
      itemDetailsId: string;
      quantity: number;
      itemDetails: {
        id: string;
        inGameName: string;
        type: string;
      };
    }>,
  ) {
    const currentItemsMap = new Map<
      string,
      {
        botInventoryId: number;
        itemDetailsId: string;
        currentQuantity: number;
        itemDetails: {
          id: string;
          inGameName: string;
          type: string;
        };
      }
    >();

    for (const item of currentBotItems) {
      const key = this.createItemKey(
        item.itemDetails.inGameName,
        item.itemDetails.type,
      );
      currentItemsMap.set(key, {
        botInventoryId: item.id,
        itemDetailsId: item.itemDetailsId,
        currentQuantity: item.quantity,
        itemDetails: item.itemDetails,
      });
    }

    return currentItemsMap;
  }

  /**
   * Builds a map of received items using composite keys
   */
  private buildReceivedItemsMap(receivedData: ReceivedItem[]) {
    const receivedItemsMap = new Map<string, ReceivedItem>();

    for (const item of receivedData) {
      const key = this.createItemKey(item.inGameName, item.type);
      receivedItemsMap.set(key, item);
    }

    return receivedItemsMap;
  }

  /**
   * Finds items that need to be removed (exist in DB but not in received inventory)
   */
  private findItemsToRemove(
    currentBotItems: Array<{
      id: number;
      itemDetailsId: string;
      itemDetails: {
        inGameName: string;
        type: string;
      };
    }>,
    receivedItemsMap: Map<string, ReceivedItem>,
  ) {
    return currentBotItems.filter((item) => {
      const key = this.createItemKey(
        item.itemDetails.inGameName,
        item.itemDetails.type,
      );
      return !receivedItemsMap.has(key);
    });
  }

  /**
   * Finds new items that need details fetched from database
   */
  private findNewItems(
    currentItemsMap: Map<string, { itemDetailsId: string }>,
    receivedItemsMap: Map<string, ReceivedItem>,
  ) {
    const newItems: Array<{ inGameName: string; type: string }> = [];

    for (const [key, item] of receivedItemsMap.entries()) {
      if (!currentItemsMap.has(key)) {
        newItems.push({ inGameName: item.inGameName, type: item.type });
      }
    }

    return newItems;
  }

  /**
   * Fetches item details for new items from database
   */
  private async fetchNewItemDetails(
    items: Array<{ inGameName: string; type: string }>,
  ) {
    if (items.length === 0) return [];

    // Fetch all items in a single query using OR conditions
    return this.prisma.itemDetails.findMany({
      where: {
        OR: items.map(({ inGameName, type }) => ({
          inGameName,
          type,
        })),
      },
      select: { id: true, inGameName: true, type: true },
    });
  }

  /**
   * Builds a map of item details using composite keys
   */
  private buildItemDetailsMap(
    currentItemsMap: Map<
      string,
      { itemDetails: { id: string; inGameName: string; type: string } }
    >,
    newItemDetails: Array<{
      id: string;
      inGameName: string;
      type: string;
    }>,
  ) {
    const itemDetailsMap = new Map<
      string,
      { id: string; inGameName: string; type: string }
    >();

    // Add existing items
    for (const [key, info] of currentItemsMap.entries()) {
      itemDetailsMap.set(key, info.itemDetails);
    }

    // Add new items
    for (const item of newItemDetails) {
      const key = this.createItemKey(item.inGameName, item.type);
      itemDetailsMap.set(key, item);
    }

    return itemDetailsMap;
  }

  /**
   * Processes inventory upserts in batches
   */
  private async processInventoryUpserts(
    botId: string,
    receivedItemsMap: Map<string, ReceivedItem>,
    itemDetailsMap: Map<
      string,
      { id: string; inGameName: string; type: string }
    >,
  ) {
    const affectedItemDetailsIds = new Set<string>();
    const upsertOperations: Array<{
      botId: string;
      itemDetailsId: string;
      quantity: number;
    }> = [];

    // Process all items
    for (const [key, item] of receivedItemsMap.entries()) {
      const itemDetails = itemDetailsMap.get(key);

      if (!itemDetails) {
        this.logger.warn(
          `Item ${item.inGameName} (${item.type}) not found in database`,
        );
        continue;
      }

      affectedItemDetailsIds.add(itemDetails.id);
      upsertOperations.push({
        botId,
        itemDetailsId: itemDetails.id,
        quantity: item.quantity,
      });
    }

    // Execute upserts in batches
    for (let i = 0; i < upsertOperations.length; i += INVENTORY_BATCH_SIZE) {
      const batch = upsertOperations.slice(i, i + INVENTORY_BATCH_SIZE);

      await this.prisma.$transaction(async (tx) => {
        const batchPromises = batch.map((operation) =>
          tx.botInventory.upsert({
            where: {
              botId_itemDetailsId: {
                botId: operation.botId,
                itemDetailsId: operation.itemDetailsId,
              },
            },
            update: { quantity: operation.quantity },
            create: {
              botId: operation.botId,
              itemDetailsId: operation.itemDetailsId,
              quantity: operation.quantity,
            },
          }),
        );

        await Promise.all(batchPromises);
      });
    }

    return affectedItemDetailsIds;
  }

  /**
   * Bulk create or update item details without touching bot inventory
   * @param data Dictionary of item details
   * @returns Boolean indicating success
   */
  async storeItemDetails(data: { items: Record<string, IncomingItemDetails> }) {
    try {
      if (!data.items) {
        throw new Error("Invalid items format - no items provided");
      }

      // Extract all assetIds for thumbnail fetching
      const assetIds: number[] = [];

      // Collect all asset IDs
      for (const [_, item] of Object.entries(data.items)) {
        const assetId = Number(item.assetId);
        if (!Number.isNaN(assetId) && assetId > 0) {
          assetIds.push(assetId);
        }
      }

      // Get thumbnails for all assets at once
      const thumbnailResults =
        await this.thumbnailService.getAssetThumbnails(assetIds);

      if (!thumbnailResults) {
        throw new Error("Failed to fetch thumbnails for item details");
      }

      // Prepare items with image URLs
      const updatedItems: Record<string, Partial<ItemDetails>> = {};

      // Process each item using the asset ID for direct lookup
      for (const [itemName, itemDetails] of Object.entries(data.items)) {
        const assetId = Number(itemDetails.assetId);

        // Get thumbnail directly using the asset ID
        const imageUrl = thumbnailResults.get(assetId) || "";

        // Add the item with its image URL
        updatedItems[itemName] = {
          ...itemDetails,
          image: imageUrl,
          rarity:
            ItemRarity[itemDetails.rarity as keyof typeof ItemRarity] ??
            ItemRarity.COMMON,
        };
      }

      // Database operations
      try {
        // Convert dictionary to array with inGameName
        const itemsArray = Object.entries(updatedItems).map(
          ([inGameName, details]) => ({
            inGameName,
            ...details,
          }),
        );

        const validatedItems = itemsArray.map((item) =>
          ItemDetailsSchema.parse(item),
        );
        const updatedItemIds: string[] = [];

        // Process all items with batched upsert operations
        const validItemsToProcess = validatedItems.filter(
          (item) => !!item.inGameName,
        );

        for (
          let i = 0;
          i < validItemsToProcess.length;
          i += INVENTORY_DETAILS_BATCH_SIZE
        ) {
          const batch = validItemsToProcess.slice(
            i,
            i + INVENTORY_DETAILS_BATCH_SIZE,
          );

          const batchResults = await this.prisma.$transaction(async (tx) => {
            const batchPromises = batch.map(async (validItem) => {
              try {
                const BLOCKED_IMAGE =
                  "https://t4.rbxcdn.com/180DAY-8bdcd57878e4ba66da6fad1b4c3b94f3";
                const imageUrl =
                  validItem.image === BLOCKED_IMAGE
                    ? undefined
                    : validItem.image;

                const item = await tx.itemDetails.upsert({
                  where: {
                    inGameName_type: {
                      inGameName: validItem.inGameName,
                      type: validItem.type,
                    },
                  },
                  update: {
                    assetId: validItem.assetId,
                    image: imageUrl,
                  },
                  create: {
                    inGameName: validItem.inGameName,
                    displayName: validItem.displayName,
                    type: validItem.type,
                    year: validItem.year,
                    image: validItem.image,
                    assetId: validItem.assetId,
                    rarity: validItem.rarity,
                    chroma: validItem.chroma,
                    stockLimit:
                      validItem.type === "Pet" || validItem.type === "Misc"
                        ? 10
                        : 189,
                  },
                });

                return item;
              } catch (error) {
                this.logger.error(
                  `Failed to upsert item ${validItem.inGameName}:`,
                  error,
                );
                throw error;
              }
            });

            return Promise.all(batchPromises);
          });

          // Collect all updated item IDs
          updatedItemIds.push(...batchResults.map((item) => item.id));
        }
        return { success: true };
      } catch (error) {
        this.logger.error("Failed to update item details:", error);
        throw error;
      }
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      this.logger.error("Failed to sync item details", { error, data });
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Set user inventory
   * @param robloxUsername User username
   * @param items Array of inventory items
   */
  async updateUserInventory(
    robloxUsername: string,
    items: z.infer<typeof ItemsMapSchema>,
  ) {
    try {
      const validatedItems = ItemsMapSchema.parse(items);

      // Find the user by robloxUsername (case-insensitive)
      const user = await this.prisma.user.findFirst({
        where: {
          robloxUsername: {
            equals: robloxUsername,
          },
        },
      });

      if (!user) {
        this.logger.error(
          `User not found for robloxUsername: ${robloxUsername}`,
        );
        return { success: false };
      }

      // Find the most recent pending inventory request
      const { recentRequestId } =
        await this.recentInventoryRequest(robloxUsername);

      // Update the inventory request to mark it as completed
      if (recentRequestId) {
        await this.prisma.inventoryRequest.update({
          where: {
            id: recentRequestId,
          },
          data: {
            completedAt: new Date(),
          },
        });
      }

      // Get all existing items that are in the inventory
      const [existingWeaponsAndMiscItems, existingPets] =
        await this.prisma.$transaction(async (tx) => {
          const weaponsAndMiscItems: string[] = [];
          const pets: string[] = [];
          for (const item of validatedItems) {
            if (item.type === "Pet") {
              pets.push(item.inGameName);
            } else {
              weaponsAndMiscItems.push(item.inGameName);
            }
          }

          return Promise.all([
            tx.itemDetails.findMany({
              where: {
                inGameName: { in: weaponsAndMiscItems },
              },
            }),
            tx.itemDetails.findMany({
              where: { inGameName: { in: pets }, type: "Pet" },
            }),
          ]);
        });

      // Delete all existing user inventory items for this user
      await this.prisma.userInventory.deleteMany({
        where: {
          user: {
            robloxUsername,
          },
        },
      });

      // Create new inventory entries for each item
      const userInventoryCreate: Array<{
        itemDetailsId: string;
        userId: string;
        quantity: number;
      }> = [];
      for (const item of validatedItems) {
        // Skip if item doesn't exist
        const existsInPets = existingPets.some(
          (pet) => pet.inGameName === item.inGameName,
        );
        const existsInWeaponsAndMiscItems = existingWeaponsAndMiscItems.some(
          (existingItem) => existingItem.inGameName === item.inGameName,
        );

        if (!existsInPets && !existsInWeaponsAndMiscItems) {
          this.logger.log(`item not found in item details: ${item.inGameName}`);
          continue;
        }

        const itemDetails = existsInPets
          ? existingPets.find((pet) => pet.inGameName === item.inGameName)
          : existingWeaponsAndMiscItems.find(
              (existingItem) => existingItem.inGameName === item.inGameName,
            );

        if (!itemDetails) {
          this.logger.error(
            `item not found in item details: ${item.inGameName}`,
          );
          continue;
        }

        // Create new user inventory entry
        userInventoryCreate.push({
          itemDetailsId: itemDetails.id,
          userId: user.id,
          quantity: item.quantity,
        });
      }

      // Batch create all new inventory items
      if (userInventoryCreate.length > 0) {
        await this.prisma.userInventory.createMany({
          data: userInventoryCreate,
        });
      }
      return { success: true };
    } catch (error) {
      this.logger.error("Failed to update user inventory", { error });
      return { success: false };
    }
  }

  /**
   * Check if user has a recent inventory request
   * @param robloxUsername User's Roblox username
   * @returns Object with request id and pending status
   */
  async recentInventoryRequest(
    robloxUsername: string,
  ): Promise<{ recentRequestId?: string; hasPendingRequest: boolean }> {
    try {
      const recentRequest = await this.prisma.inventoryRequest.findFirst({
        where: { user: { robloxUsername }, completedAt: null },
        orderBy: { createdAt: "desc" },
      });

      // Only return true if we found a request AND it's not completed
      const hasPendingRequest =
        recentRequest !== null && recentRequest.completedAt === null;

      return {
        recentRequestId: recentRequest?.id,
        hasPendingRequest,
      };
    } catch (error) {
      this.logger.error("Failed to check inventory request status", {
        error,
        robloxUsername,
      });
      return { hasPendingRequest: false };
    }
  }

  /**
   * Sync bot inventory - gets current items, compares with received items,
   * deletes missing items, and updates/creates remaining items
   * @param data Bot inventory data
   */
  async syncBotInventory(data: z.infer<typeof BotInventorySchema>) {
    try {
      const validatedData = BotInventorySchema.parse(data);

      // Get all current items for this bot
      const currentBotItems = await this.prisma.botInventory.findMany({
        where: { botId: validatedData.id },
        include: {
          itemDetails: true,
        },
      });

      // Build maps using composite keys (inGameName:type)
      const currentItemsMap = this.buildCurrentItemsMap(currentBotItems);
      const receivedItemsMap = this.buildReceivedItemsMap(validatedData.items);

      // Find items to remove (exist in DB but not in received inventory)
      const itemsToRemove = this.findItemsToRemove(
        currentBotItems,
        receivedItemsMap,
      );

      const removedItemDetailsIds: string[] = [];

      // Handle item removal - skip items allocated to active trades
      if (itemsToRemove.length > 0) {
        // Find item details IDs that are currently allocated to in-progress trades for this bot
        const itemsInActiveTrades = await this.prisma.tradeItem.findMany({
          where: {
            tradeRole: TradeRole.APP,
            itemDetailsId: {
              in: itemsToRemove.map((item) => item.itemDetailsId),
            },
            botTrade: {
              botId: validatedData.id,
              status: BotTradeStatus.IN_PROGRESS,
              trade: { status: TradeStatus.IN_PROGRESS },
            },
          },
          select: { itemDetailsId: true },
        });

        const activeTradeItemIds = new Set(
          itemsInActiveTrades.map((item) => item.itemDetailsId),
        );

        const safeToRemove = itemsToRemove.filter(
          (item) => !activeTradeItemIds.has(item.itemDetailsId),
        );

        if (safeToRemove.length < itemsToRemove.length) {
          this.logger.log(
            `Skipping deletion of ${itemsToRemove.length - safeToRemove.length} items allocated to active trades for bot ${validatedData.id}`,
          );
        }

        removedItemDetailsIds.push(
          ...safeToRemove.map((item) => item.itemDetailsId),
        );

        if (safeToRemove.length > 0) {
          await this.prisma.botInventory.deleteMany({
            where: {
              botId: validatedData.id,
              id: {
                in: safeToRemove.map((item) => Number(item.id)),
              },
            },
          });
        }
      }

      // Find and fetch new items
      const newItemsToFetch = this.findNewItems(
        currentItemsMap,
        receivedItemsMap,
      );
      const newItemDetails = await this.fetchNewItemDetails(newItemsToFetch);

      // Build complete item details map
      const itemDetailsMap = this.buildItemDetailsMap(
        currentItemsMap,
        newItemDetails,
      );

      // Process upserts
      const affectedItemDetailsIds = await this.processInventoryUpserts(
        validatedData.id,
        receivedItemsMap,
        itemDetailsMap,
      );

      // Update quantities for all affected items
      const allAffectedItemIds = [
        ...removedItemDetailsIds,
        ...Array.from(affectedItemDetailsIds),
      ];

      if (allAffectedItemIds.length > 0) {
        this.logger.log(
          `Updating quantities for ${allAffectedItemIds.length} affected items`,
        );
        const results =
          await this.quantityCalculator.updateMultipleItemQuantities(
            allAffectedItemIds,
          );
        this.logger.log("Quantity update completed for all affected items");

        await Promise.all(
          results.map((result) =>
            this.pubSub.publish("item:quantity", {
              itemDetailsId: result.itemId,
              availableQuantity: result.availableQuantity,
            }),
          ),
        );
      }
    } catch (error) {
      this.logger.error("Failed to sync bot inventory:", error);
      throw error;
    }
  }

  /**
   * Get bot inventory from database
   * @param botId Bot ID
   * @returns Bot inventory as dictionary format
   */
  async getBotInventory(botId: string) {
    try {
      const botInventory = await this.prisma.botInventory.findMany({
        where: { botId },
        include: {
          itemDetails: {
            select: {
              inGameName: true,
              type: true,
            },
          },
        },
      });

      const inventoryDict: Record<string, { quantity: number; type: string }> =
        {};

      for (const item of botInventory) {
        inventoryDict[item.itemDetails.inGameName] = {
          quantity: item.quantity,
          type: item.itemDetails.type,
        };
      }

      return inventoryDict;
    } catch (error) {
      this.logger.error("Error getting bot inventory:", error);
      return null;
    }
  }

  /**
   * Get user inventory from database
   * @param robloxUserId User ID
   * @returns User inventory as dictionary format
   */
  async getUserInventory(robloxUserId: string) {
    try {
      const userInventory = await this.prisma.userInventory.findMany({
        where: { user: { robloxUserId } },
        include: {
          itemDetails: {
            select: {
              inGameName: true,
            },
          },
        },
      });

      // Convert to dictionary format: { itemName: { quantity: number } }
      const inventoryDict: Record<string, number> = {};

      for (const item of userInventory) {
        inventoryDict[item.itemDetails.inGameName] = item.quantity;
      }

      return inventoryDict;
    } catch (error) {
      this.logger.error("Error getting user inventory:", error);
      return null;
    }
  }

  async settleTradeItemQuantitiesOnComplete(botTradeId: BotTrade["id"]) {
    try {
      const updatedItems = await this.prisma.$transaction(async (tx) => {
        const botTrade = await tx.botTrade.findUnique({
          where: { id: botTradeId },
          select: {
            id: true,
            botId: true,
            items: {
              select: {
                itemDetailsId: true,
                quantity: true,
                tradeRole: true,
              },
            },
          },
        });

        if (!botTrade) {
          throw new Error(`No bot trade found for botTradeId=${botTradeId}`);
        }

        const botId = botTrade.botId;
        const items = botTrade.items;

        // Aggregate quantities per itemDetailsId to reduce queries
        const decByItem = new Map<string, number>(); // APP -> decrement
        const incByItem = new Map<string, number>(); // non-APP -> increment

        for (const it of items) {
          if (!it.itemDetailsId || it.quantity <= 0) continue;

          const map = it.tradeRole === "APP" ? decByItem : incByItem;
          map.set(
            it.itemDetailsId,
            (map.get(it.itemDetailsId) ?? 0) + it.quantity,
          );
        }

        if (decByItem.size === 0 && incByItem.size === 0) {
          throw new Error(
            `No valid items to process for botTradeId=${botTradeId}`,
          );
        }

        const itemsToPublish: ItemQuantityMessage[] = [];

        // 1) Handle APP decrements (botInventory + itemDetails)
        for (const [itemDetailsId, decQty] of decByItem) {
          // --- botInventory: decrement if possible, then delete if it hits 0
          const invDec = await tx.botInventory.updateMany({
            where: {
              botId,
              itemDetailsId,
              quantity: { gte: decQty },
            },
            data: {
              quantity: { decrement: decQty },
            },
          });

          if (invDec.count === 0) {
            throw new Error(
              `Invariant failed: botInventory insufficient for botId=${botId}, itemDetailsId=${itemDetailsId}, needed=${decQty}`,
            );
          }

          // Clean up zero rows
          await tx.botInventory.deleteMany({
            where: { botId, itemDetailsId, quantity: 0 },
          });

          // Decrement totalQuantity and clamp availableQuantity in one atomic
          // statement. LEAST is a no-op on the normal path (available already
          // reserved) and restores the invariant on the recovery path where
          // releaseReservedItems restored availability before the promotion.
          const rows = await tx.$queryRaw<
            { id: string; available_quantity: number }[]
          >`
            UPDATE item_details
            SET
              total_quantity = total_quantity - ${decQty}::int,
              available_quantity = LEAST(available_quantity, total_quantity - ${decQty}::int)
            WHERE id = ${itemDetailsId} AND total_quantity >= ${decQty}::int
            RETURNING id, available_quantity
          `;

          if (rows.length === 0) {
            throw new Error(
              `Invariant failed: itemDetails insufficient totalQuantity for itemDetailsId=${itemDetailsId}, needed=${decQty}`,
            );
          }

          // Publish the APP-role decrement so web clients see the new
          // availability. Previously only USER-role increments were published,
          // which meant APP decrements were silently applied.
          itemsToPublish.push({
            itemDetailsId: rows[0].id,
            availableQuantity: rows[0].available_quantity,
          });
        }

        // 2) Handle USER increments (botInventory + itemDetails)
        for (const [itemDetailsId, incQty] of incByItem) {
          await tx.botInventory.upsert({
            where: { botId_itemDetailsId: { botId, itemDetailsId } },
            update: { quantity: { increment: incQty } },
            create: { botId, itemDetailsId, quantity: incQty },
          });

          const updated = await tx.itemDetails.update({
            where: { id: itemDetailsId },
            data: {
              totalQuantity: { increment: incQty },
              availableQuantity: { increment: incQty },
            },
          });

          itemsToPublish.push({
            itemDetailsId: updated.id,
            availableQuantity: updated.availableQuantity,
          });
        }

        return itemsToPublish;
      });

      // Publish updated quantities after transaction commits
      await Promise.all(
        updatedItems.map((item) => this.pubSub.publish("item:quantity", item)),
      );
    } catch (error) {
      this.logger.error("Error revalidating trade items:", error);
    }
  }

  async releaseReservedItems(
    tx: Prisma.TransactionClient,
    botTradeId: BotTrade["id"],
  ): Promise<{ itemDetailsId: string; availableQuantity: number }[]> {
    try {
      // use the prisma client for the read operation
      const botTrade = await this.prisma.botTrade.findUnique({
        where: { id: botTradeId },
        select: {
          items: {
            select: { itemDetailsId: true, quantity: true, tradeRole: true },
          },
        },
      });
      if (!botTrade) return [];

      const releaseByItem = new Map<string, number>();

      for (const it of botTrade.items) {
        if (!it.itemDetailsId || it.quantity <= 0) continue;
        if (it.tradeRole !== "APP") continue; // only APP stock was reserved
        releaseByItem.set(
          it.itemDetailsId,
          (releaseByItem.get(it.itemDetailsId) ?? 0) + it.quantity,
        );
      }

      if (releaseByItem.size === 0) return []; // all the items were USER role

      const updatedItems: {
        itemDetailsId: string;
        availableQuantity: number;
      }[] = [];

      for (const [itemDetailsId, qty] of releaseByItem) {
        const updated = await tx.itemDetails.update({
          where: { id: itemDetailsId },
          data: { availableQuantity: { increment: qty } },
        });
        updatedItems.push({
          itemDetailsId: updated.id,
          availableQuantity: updated.availableQuantity,
        });
      }

      return updatedItems;
    } catch (e) {
      this.logger.error("Error releasing reservation:", e);
      return [];
    }
  }
}
