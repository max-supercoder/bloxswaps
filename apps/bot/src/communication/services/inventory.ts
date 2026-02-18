import {
  type BotTrade,
  BotTradeStatus,
  type ItemDetails,
  ItemRarity,
  type Prisma,
  TradeRole,
  TradeStatus,
  prisma,
} from "@bloxswaps/database";
import type { z } from "zod";
import { getAssetThumbnails } from "../../bot-management/socials/index.js";
import { BotInventorySchema, ItemDetailsSchema, type ItemsMapSchema } from "../../schemas/index.js";
import type { IncomingItemDetails } from "../websocket/schemas/inventory.js";
import { quantityCalculator } from "./quantity-calculator.js";

// Helper types and functions for inventory sync
type ReceivedItem = {
  quantity: number;
  type: string;
  inGameName: string;
};

/**
 * Creates a composite key for uniquely identifying items (inGameName + type)
 */
function createItemKey(inGameName: string, type: string): string {
  return `${inGameName}:${type}`;
}

/**
 * Builds a map of current inventory items using composite keys
 */
function buildCurrentItemsMap(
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
    const key = createItemKey(item.itemDetails.inGameName, item.itemDetails.type);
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
function buildReceivedItemsMap(receivedData: ReceivedItem[]) {
  const receivedItemsMap = new Map<string, ReceivedItem>();

  for (const item of receivedData) {
    const key = createItemKey(item.inGameName, item.type);
    receivedItemsMap.set(key, item);
  }

  return receivedItemsMap;
}

/**
 * Finds items that need to be removed (exist in DB but not in received inventory)
 */
function findItemsToRemove(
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
    const key = createItemKey(item.itemDetails.inGameName, item.itemDetails.type);
    return !receivedItemsMap.has(key);
  });
}

/**
 * Finds new items that need details fetched from database
 */
function findNewItems(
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
async function fetchNewItemDetails(items: Array<{ inGameName: string; type: string }>) {
  if (items.length === 0) {
    return [];
  }

  // Fetch all items in a single query using OR conditions
  return prisma.itemDetails.findMany({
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
function buildItemDetailsMap(
  currentItemsMap: Map<string, { itemDetails: { id: string; inGameName: string; type: string } }>,
  newItemDetails: Array<{
    id: string;
    inGameName: string;
    type: string;
  }>,
) {
  const itemDetailsMap = new Map<string, { id: string; inGameName: string; type: string }>();

  // Add existing items
  for (const [key, info] of currentItemsMap.entries()) {
    itemDetailsMap.set(key, info.itemDetails);
  }

  // Add new items
  for (const item of newItemDetails) {
    const key = createItemKey(item.inGameName, item.type);
    itemDetailsMap.set(key, item);
  }

  return itemDetailsMap;
}

/**
 * Processes inventory upserts in batches
 */
async function processInventoryUpserts(
  botId: string,
  receivedItemsMap: Map<string, ReceivedItem>,
  itemDetailsMap: Map<string, { id: string; inGameName: string; type: string }>,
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
      console.warn(`Item ${item.inGameName} (${item.type}) not found in database`);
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
  const BATCH_SIZE = 20;
  for (let i = 0; i < upsertOperations.length; i += BATCH_SIZE) {
    const batch = upsertOperations.slice(i, i + BATCH_SIZE);

    await prisma.$transaction(async (tx) => {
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

export const inventoryService = {
  /**
   * Bulk create or update item details without touching bot inventory
   * @param data Dictionary of item details
   * @returns Boolean indicating success
   */
  storeItemDetails: async (data: { items: Record<string, IncomingItemDetails> }) => {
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
      const thumbnailResults = await getAssetThumbnails(assetIds);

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
          rarity: ItemRarity[itemDetails.rarity as keyof typeof ItemRarity] ?? ItemRarity.COMMON,
        };
      }

      // Database operations (Previously in bulkUpsertItemDetails)
      try {
        // Convert dictionary to array with inGameName
        const itemsArray = Object.entries(updatedItems).map(([inGameName, details]) => ({
          inGameName,
          ...details,
        }));

        const validatedItems = itemsArray.map((item) => ItemDetailsSchema.parse(item));
        const updatedItemIds: string[] = [];

        // Process all items with batched upsert operations
        const validItemsToProcess = validatedItems.filter((item) => !!item.inGameName);
        const BATCH_SIZE = 15; // Smaller batch size for item details upserts

        for (let i = 0; i < validItemsToProcess.length; i += BATCH_SIZE) {
          const batch = validItemsToProcess.slice(i, i + BATCH_SIZE);

          const batchResults = await prisma.$transaction(async (tx) => {
            const batchPromises = batch.map(async (validItem) => {
              try {
                // Use upsert to handle both create and update cases
                const item = await tx.itemDetails.upsert({
                  where: {
                    inGameName_type: {
                      inGameName: validItem.inGameName,
                      type: validItem.type,
                    },
                  },
                  update: {
                    assetId: validItem.assetId,
                    image: validItem.image,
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
                    stockLimit: validItem.type === "Pet" || validItem.type === "Misc" ? 10 : 189,
                  },
                });

                return item;
              } catch (error) {
                console.error(`Failed to upsert item ${validItem.inGameName}:`, error);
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
        console.error("Failed to update item details:", error);
        throw error;
      }
    } catch (error: any) {
      console.error("Failed to sync item details", { error, data });
      return { success: false, error: error.message };
    }
  },

  /**
   * Set user inventory
   * @param robloxUserId User ID
   * @param inventory Dictionary of inventory items
   */
  updateUserInventory: async (robloxUsername: string, items: z.infer<typeof ItemsMapSchema>) => {
    try {
      // Find the user by robloxUsername (case-insensitive)
      const user = await prisma.user.findFirst({
        where: {
          robloxUsername: {
            equals: robloxUsername,
            mode: "insensitive",
          },
        },
      });

      if (!user) {
        console.error(`User not found for robloxUsername: ${robloxUsername}`);
        return { success: false };
      }

      // Find the most recent pending inventory request
      const { recentRequestId } = await inventoryService.recentInventoryRequest(robloxUsername);

      // Update the inventory request to mark it as completed
      if (recentRequestId) {
        await prisma.inventoryRequest.update({
          where: {
            id: recentRequestId,
          },
          data: {
            completedAt: new Date(),
          },
        });
      }

      // Get all existing items that are in the inventory
      const [existingWeaponsAndMiscItems, existingPets] = await prisma.$transaction(async (tx) => {
        const weaponsAndMiscItems = [];
        const pets = [];
        for (const item of items) {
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

      // Create a map for quick lookup

      // Delete all existing user inventory items for this user
      await prisma.userInventory.deleteMany({
        where: {
          user: {
            robloxUsername,
          },
        },
      });

      // Create new inventory entries for each item
      const userInventoryCreate = [];
      for (const item of items || []) {
        // Skip if item doesn't exist
        const existsInPets = existingPets.some((pet) => pet.inGameName === item.inGameName);
        const existsInWeaponsAndMiscItems = existingWeaponsAndMiscItems.some(
          (existingItem) => existingItem.inGameName === item.inGameName,
        );

        if (!existsInPets && !existsInWeaponsAndMiscItems) {
          console.log(`item not found in item details: ${item.inGameName}`);
          continue;
        }

        const itemDetails = existsInPets
          ? existingPets.find((pet) => pet.inGameName === item.inGameName)
          : existingWeaponsAndMiscItems.find(
              (existingItem) => existingItem.inGameName === item.inGameName,
            );

        if (!itemDetails) {
          console.error(`item not found in item details: ${item.inGameName}`);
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
        await prisma.userInventory.createMany({
          data: userInventoryCreate,
        });
      }
      return { success: true };
    } catch (error) {
      console.error("Failed to update user inventory", { error });
      return { success: false };
    }
  },

  /**
   * Check if user has a recent inventory request
   * @param userId User ID
   * @returns Boolean indicating if user has a recent request
   */
  recentInventoryRequest: async (
    robloxUsername: string,
  ): Promise<{ recentRequestId?: string; hasPendingRequest: boolean }> => {
    try {
      const recentRequest = await prisma.inventoryRequest.findFirst({
        where: { user: { robloxUsername }, completedAt: null },
        orderBy: { createdAt: "desc" },
      });

      // Only return true if we found a request AND it's not completed
      const hasPendingRequest = recentRequest !== null && recentRequest.completedAt === null;

      return {
        recentRequestId: recentRequest?.id,
        hasPendingRequest,
      };
    } catch (error) {
      console.error("Failed to check inventory request status", { error, robloxUsername });
      return { hasPendingRequest: false };
    }
  },

  /**
   * Sync bot inventory - gets current items, compares with received items, deletes missing items, and updates/creates remaining items
   * @param data Bot inventory data
   */
  syncBotInventory: async (data: z.infer<typeof BotInventorySchema>) => {
    try {
      const validatedData = BotInventorySchema.parse(data);

      // Get all current items for this bot
      const currentBotItems = await prisma.botInventory.findMany({
        where: { botId: validatedData.id },
        include: {
          itemDetails: true,
        },
      });

      // Build maps using composite keys (inGameName:type)
      const currentItemsMap = buildCurrentItemsMap(currentBotItems);
      const receivedItemsMap = buildReceivedItemsMap(validatedData.items);

      // Find items to remove (exist in DB but not in received inventory)
      const itemsToRemove = findItemsToRemove(currentBotItems, receivedItemsMap);

      const removedItemDetailsIds: string[] = [];

      // Handle item removal - skip items allocated to active trades
      if (itemsToRemove.length > 0) {
        // Find item details IDs that are currently allocated to in-progress trades for this bot
        const itemsInActiveTrades = await prisma.tradeItem.findMany({
          where: {
            tradeRole: TradeRole.APP,
            itemDetailsId: { in: itemsToRemove.map((item) => item.itemDetailsId) },
            botTrade: {
              botId: validatedData.id,
              status: BotTradeStatus.IN_PROGRESS,
              trade: { status: TradeStatus.IN_PROGRESS },
            },
          },
          select: { itemDetailsId: true },
        });

        const activeTradeItemIds = new Set(itemsInActiveTrades.map((item) => item.itemDetailsId));

        const safeToRemove = itemsToRemove.filter(
          (item) => !activeTradeItemIds.has(item.itemDetailsId),
        );

        if (safeToRemove.length < itemsToRemove.length) {
          console.log(
            `Skipping deletion of ${itemsToRemove.length - safeToRemove.length} items allocated to active trades for bot ${validatedData.id}`,
          );
        }

        removedItemDetailsIds.push(...safeToRemove.map((item) => item.itemDetailsId));

        if (safeToRemove.length > 0) {
          await prisma.botInventory.deleteMany({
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
      const newItemsToFetch = findNewItems(currentItemsMap, receivedItemsMap);
      const newItemDetails = await fetchNewItemDetails(newItemsToFetch);

      // Build complete item details map
      const itemDetailsMap = buildItemDetailsMap(currentItemsMap, newItemDetails);

      // Process upserts
      const affectedItemDetailsIds = await processInventoryUpserts(
        validatedData.id,
        receivedItemsMap,
        itemDetailsMap,
      );

      // Update quantities for all affected items
      const allAffectedItemIds = [...removedItemDetailsIds, ...Array.from(affectedItemDetailsIds)];

      if (allAffectedItemIds.length > 0) {
        console.log(`Updating quantities for ${allAffectedItemIds.length} affected items`);
        await quantityCalculator.updateMultipleItemQuantities(allAffectedItemIds);
        console.log("Quantity update completed for all affected items");
      }
    } catch (error) {
      console.error("Failed to sync bot inventory:", error);
      throw error;
    }
  },

  /**
   * Get bot inventory from database
   * @param botId Bot ID
   * @returns Bot inventory as dictionary format
   */
  getBotInventory: async (botId: string) => {
    try {
      const botInventory = await prisma.botInventory.findMany({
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

      const inventoryDict: Record<string, { quantity: number; type: string }> = {};

      for (const item of botInventory) {
        inventoryDict[item.itemDetails.inGameName] = {
          quantity: item.quantity,
          type: item.itemDetails.type,
        };
      }

      return inventoryDict;
    } catch (error) {
      console.error("Error getting bot inventory:", error);
      return null;
    }
  },

  /**
   * Get user inventory from database
   * @param robloxUserId User ID
   * @returns User inventory as dictionary format
   */
  getUserInventory: async (robloxUserId: string) => {
    try {
      const userInventory = await prisma.userInventory.findMany({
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
      console.error("Error getting user inventory:", error);
      return null;
    }
  },
  settleTradeItemQuantitiesOnComplete: async (botTradeId: BotTrade["id"]) => {
    try {
      await prisma.$transaction(async (tx) => {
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
          console.log("error", `No bot trade found for trade`, { tradeId: botTradeId });
          return;
        }

        const botId = botTrade.botId;
        const items = botTrade.items;

        // Aggregate quantities per itemDetailsId to reduce queries
        const decByItem = new Map<string, number>(); // APP -> decrement
        const incByItem = new Map<string, number>(); // non-APP -> increment

        for (const it of items) {
          if (!it.itemDetailsId || it.quantity <= 0) continue;

          const map = it.tradeRole === "APP" ? decByItem : incByItem;
          map.set(it.itemDetailsId, (map.get(it.itemDetailsId) ?? 0) + it.quantity);
        }

        if (decByItem.size === 0 && incByItem.size === 0) return; // somehow no items to process

        // 1) Handle APP decrements (botInventory + itemDetails)
        for (const [itemDetailsId, decQty] of decByItem) {
          // --- botInventory: decrement if possible, then delete if it hits 0
          // Decrement only if quantity >= decQty.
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
            // Either inventory row missing, or not enough qty -> inconsistent state.
            throw new Error(
              `Invariant failed: botInventory insufficient for botId=${botId}, itemDetailsId=${itemDetailsId}, needed=${decQty}`,
            );
          }

          // Clean up zero rows
          await tx.botInventory.deleteMany({
            where: { botId, itemDetailsId, quantity: 0 },
          });

          // --- itemDetails: decrement totalQuantity, clamp availableQuantity to >= 0
          // Case A: enough available -> decrement both
          const a = await tx.itemDetails.updateMany({
            where: {
              id: itemDetailsId,
              totalQuantity: { gte: decQty },
              availableQuantity: { gte: decQty },
            },
            data: {
              totalQuantity: { decrement: decQty },
              availableQuantity: { decrement: decQty },
            },
          });

          // Case B: not enough available (but enough total) -> decrement total, set available=0
          const b = await tx.itemDetails.updateMany({
            where: {
              id: itemDetailsId,
              totalQuantity: { gte: decQty },
              availableQuantity: { lt: decQty },
            },
            data: {
              totalQuantity: { decrement: decQty },
              availableQuantity: 0,
            },
          });

          if (a.count + b.count === 0) {
            // totalQuantity < decQty (or row missing) -> inconsistent state
            throw new Error(
              `Invariant failed: itemDetails insufficient totalQuantity for itemDetailsId=${itemDetailsId}, needed=${decQty}`,
            );
          }
        }

        // 2) Handle USER increments (botInventory + itemDetails)
        for (const [itemDetailsId, incQty] of incByItem) {
          await tx.botInventory.upsert({
            where: { botId_itemDetailsId: { botId, itemDetailsId } },
            update: { quantity: { increment: incQty } },
            create: { botId, itemDetailsId, quantity: incQty },
          });

          await tx.itemDetails.update({
            where: { id: itemDetailsId },
            data: {
              totalQuantity: { increment: incQty },
              availableQuantity: { increment: incQty },
            },
          });
        }
      });
    } catch (error) {
      console.error("Error revalidating trade items:", error);
    }
  },
  releaseReservedItems: async (tx: Prisma.TransactionClient, botTradeId: BotTrade["id"]) => {
    try {
      // use the prisma client for the read operation
      const botTrade = await prisma.botTrade.findUnique({
        where: { id: botTradeId },
        select: {
          items: { select: { itemDetailsId: true, quantity: true, tradeRole: true } },
        },
      });
      if (!botTrade) return;

      const releaseByItem = new Map<string, number>();

      for (const it of botTrade.items) {
        if (!it.itemDetailsId || it.quantity <= 0) continue;
        if (it.tradeRole !== "APP") continue; // only APP stock was reserved
        releaseByItem.set(
          it.itemDetailsId,
          (releaseByItem.get(it.itemDetailsId) ?? 0) + it.quantity,
        );
      }

      if (releaseByItem.size === 0) return; // all the items were USER role

      for (const [itemDetailsId, qty] of releaseByItem) {
        await tx.itemDetails.update({
          where: { id: itemDetailsId },
          data: { availableQuantity: { increment: qty } },
        });
      }
    } catch (e) {
      console.error("Error releasing reservation:", e);
    }
  },
};
