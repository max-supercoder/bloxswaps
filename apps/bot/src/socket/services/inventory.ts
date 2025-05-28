import { prisma, BotInventory, TradeStatus, ItemDetails } from '@bloxswaps/database';
import { BotInventorySchema, ItemDetailsSchema, UserInventorySchema } from '../../schemas/index.js';
import { userService } from './user.js';
import { getAssetThumbnails } from '../../bot-management/socials.js';
import { z } from 'zod';
export const inventoryService = {

  /**
   * Bulk create or update item details without touching bot inventory
   * @param data Dictionary of item details
   * @returns Boolean indicating success
   */
  storeItemDetails: async (data: { items: Record<string, ItemDetails> }) => {
    try {
      if (!data.items) {
        throw new Error('Invalid items format - no items provided');
      }

      // Extract all assetIds for thumbnail fetching
      const assetIds: number[] = [];

      // Collect all asset IDs
      Object.entries(data.items).forEach(([_, item]) => {
        const assetId = Number(item.assetId);
        if (!isNaN(assetId) && assetId > 0) {
          assetIds.push(assetId);
        }
      });

      // Get thumbnails for all assets at once
      const thumbnailResults = await getAssetThumbnails(assetIds);

      // Create a Map for efficient asset ID to thumbnail lookup
      const thumbnailMap = new Map<number, string>();

      // Map each assetId to its thumbnail  
      assetIds.forEach((assetId, index) => {
        thumbnailMap.set(assetId, thumbnailResults[index]);
      });

      // Prepare items with image URLs
      const updatedItems: Record<string, ItemDetails> = {};

      // Process each item using the asset ID for direct lookup
      Object.entries(data.items).forEach(([itemName, itemDetails]) => {
        const assetId = Number(itemDetails.assetId);

        // Get thumbnail directly using the asset ID
        const imageUrl = thumbnailMap.get(assetId) || "";
        // Add the item with its image URL
        updatedItems[itemName] = {
          ...itemDetails,
          image: imageUrl
        };
      });

      // Database operations (Previously in bulkUpsertItemDetails)
      try {
        // Convert dictionary to array with inGameName
        const itemsArray = Object.entries(updatedItems).map(([inGameName, details]) => ({
          inGameName,
          ...(details as object)
        }));

        const validatedItems = itemsArray.map(item => ItemDetailsSchema.parse(item));
        const updatedItemIds: string[] = [];

        // Process all items with proper upsert operation
        const upsertPromises = validatedItems
          .filter(item => !!item.inGameName)
          .map(async (validItem) => {
            try {
              // Use upsert to handle both create and update cases
              const item = await prisma.itemDetails.upsert({
                where: {
                  inGameName: validItem.inGameName
                },
                update: {
                  assetId: validItem.assetId,
                  image: validItem.image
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
                  stockLimit: 189
                }
              });

              updatedItemIds.push(item.id);
              return item;
            } catch (error) {
              console.error(`Failed to upsert item ${validItem.inGameName}:`, error);
              throw error;
            }
          });

        await Promise.all(upsertPromises);
        return { success: true };
      } catch (error) {
        console.error('Failed to update item details:', error);
        throw error;
      }
    } catch (error: any) {
      console.error('Failed to sync item details', { error, data });
      return { success: false, error: error.message };
    }
  },

  /**
   * Get all bots with their inventory details
   * @returns Array of bots with detailed inventory
   */
  // getBotsWithInventory: async () => {
  //   try {
  //     const bots = await prisma.bot.findMany({
  //       include: {
  //         inventories: {
  //           include: {
  //             itemDetails: true
  //           }
  //         }
  //       }
  //     });

  //     // Format the response to match the expected structure
  //     return bots.map(bot => ({
  //       id: bot.id,
  //       name: bot.name,
  //       inventory: bot.inventories.map(inv => ({
  //         inGameName: inv.itemDetails.inGameName,
  //         type: inv.itemDetails.type,
  //         quantity: inv.quantity
  //       }))
  //     }));
  //   } catch (error) {
  //     console.error('Failed to get bots with inventory:', error);
  //     throw error;
  //   }
  // },


  /**
   * Create inventory request
   * @param userId User ID
   * @returns Boolean indicating success
   */

  // createInventoryRequest: async (userId: string) => {
  //   try {
  //     // First find the user
  //     const user = await userService.getUser(userId);
  //     // Create a new inventory request
  //     await prisma.inventoryRequest.create({
  //       data: {
  //         userId: user.id
  //       }
  //     });

  //     console.log(`Created inventory request for user ${userId}`);
  //     return true;
  //   } catch (error) {
  //     console.error('Failed to create user inventory request', { error });
  //     throw error;
  //   }
  // },


  /**
   * Set user inventory
   * @param userId User ID
   * @param inventory Dictionary of inventory items
   */
  updateUserInventory: async (data: z.infer<typeof UserInventorySchema>) => {
    try {
      // Directly use Zod schema validation
      const validatedData = UserInventorySchema.parse(data);

      // First find the user
      const user = await userService.getUser(validatedData.userId);

      // Find the most recent pending inventory request
      const { recentRequestId } = await inventoryService.recentInventoryRequest(validatedData.userId);

      // Update the inventory request to mark it as completed
      if (recentRequestId) {
        await prisma.inventoryRequest.update({
          where: {
            id: recentRequestId
          },
          data: {
            completedAt: new Date()
          }
        });
      }

      // Track item names in the new inventory for later comparison
      const newInventoryItemNames = new Set(Object.keys(validatedData.inventory || {}));

      // Get all existing items that are in the inventory
      const existingItems = await prisma.itemDetails.findMany({
        where: {
          inGameName: {
            in: Array.from(newInventoryItemNames)
          }
        }
      });

      // Create a map for quick lookup
      const existingItemsMap = new Map(
        existingItems.map(item => [item.inGameName, item])
      );

      // Delete all existing user inventory items for this user
      await prisma.userInventory.deleteMany({
        where: {
          userId: user.id
        }
      });

      // Create new inventory entries for each item
      const userInventoryCreate = [];
      for (const [inGameName, details] of Object.entries(validatedData.inventory || {})) {
        // Skip if item doesn't exist
        if (!existingItemsMap.has(inGameName)) {
          console.log(`item not found in item details: ${inGameName}`);
          continue;
        }

        const itemDetails = existingItemsMap.get(inGameName)!;

        // Create new user inventory entry
        userInventoryCreate.push({
          itemDetailsId: itemDetails.id,
          userId: user.id,
          quantity: (details as any).quantity
        });
      }

      // Batch create all new inventory items
      if (userInventoryCreate.length > 0) {
        await prisma.userInventory.createMany({
          data: userInventoryCreate
        });
      }
      return { success: true };
    } catch (error) {
      console.error('Failed to update user inventory', { error });
      return { success: false };
    }
  },

  /**
   * Update available quantities for items whose availability needs restoring (e.g., cancelled trade) or incrementing (e.g., completed trade).
   * @param tradeId The ID of the trade
   * @param status The status of the trade (cancelled or completed)
   * @param itemsToUpdate Array of objects containing itemDetailsId and quantity to increment.
   */
  updateItemAvailability: async (tradeId: string, status: TradeStatus, reason: string | null, itemsToUpdate: Array<{ itemDetailsId: string, quantity: number }>, decrement: boolean) => {
    try {
      // Use a transaction to ensure atomicity
      await prisma.$transaction(async (tx) => {
        // Update the trade status
        await tx.trade.update({
          where: { id: tradeId },
          data: { status, reason }
        });

        // Determine the multiplier based on trade status
        // Cancelled trades restore items (positive), completed trades remove items (negative)
        const multiplier = decrement ? -1 : 1;

        // Group items by itemDetailsId and sum their quantities
        const itemQuantityMap = new Map<string, number>();

        itemsToUpdate.forEach(item => {
          const currentTotal = itemQuantityMap.get(item.itemDetailsId) || 0;
          itemQuantityMap.set(item.itemDetailsId, currentTotal + item.quantity);
        });

        // Batch update all items using the grouped quantities
        const updatePromises = Array.from(itemQuantityMap.entries()).map(([itemDetailsId, totalQuantity]) =>
          tx.itemDetails.update({
            where: { id: itemDetailsId },
            data: {
              availableQuantity: {
                increment: totalQuantity * multiplier
              }
            }
          })
        );

        // Execute all updates in parallel
        await Promise.all(updatePromises);

        // Log the number of unique items updated
        console.log(`Updated availability for ${itemQuantityMap.size} unique items (trade ${tradeId}, status: ${status})`);
      });
    } catch (error) {
      console.error(`Error updating item availability:`, { error, itemsToUpdate, tradeId, status });
      throw error; // Re-throw the error for centralized handling
    }
  },

  /**
   * Check if user has a recent inventory request
   * @param userId User ID
   * @returns Boolean indicating if user has a recent request
   */
  recentInventoryRequest: async (userId: string) => {
    try {
      // Check for the most recent request using the Prisma client
      const user = await userService.getUser(userId);
      const recentRequest = await prisma.inventoryRequest.findFirst({
        where: { userId: user.id, completedAt: null },
        orderBy: { createdAt: 'desc' }
      });

      // Only return true if we found a request AND it's not completed
      const hasPendingRequest = recentRequest !== null && recentRequest.completedAt === null;

      return {
        recentRequestId: recentRequest?.id,
        hasPendingRequest,
        userId
      };
    } catch (error) {
      console.error('Failed to check inventory request status', { error, userId });
      return { recentRequestId: null, hasPendingRequest: false, userId };
    }
  },

  /**
   * Sync bot inventory - gets current items, compares with received items, deletes missing items, and updates/creates remaining items
   * @param data Bot inventory data
   */
  syncBotInventory: async (data: BotInventory[], availableQuantity: boolean) => {
    try {
      const validatedData = BotInventorySchema.parse(data);

      // Get all current items for this bot
      const currentBotItems = await prisma.botInventory.findMany({
        where: { botId: validatedData.id },
        include: {
          itemDetails: {
            select: {
              id: true,
              inGameName: true
            }
          }
        }
      });

      // Create maps for efficient lookups
      const currentItemsMap = new Map(
        currentBotItems.map(item => [item.itemDetails.inGameName, {
          botInventoryId: item.id,
          itemDetailsId: item.itemDetailsId,
          currentQuantity: item.quantity,
          itemDetails: item.itemDetails
        }])
      );

      const receivedItemNames = new Set(Object.keys(validatedData.inventory));

      // Find items to remove (exist in DB but not in received inventory)
      const itemsToRemove = currentBotItems.filter(item =>
        !receivedItemNames.has(item.itemDetails.inGameName)
      );

      const removedItemDetailsIds: string[] = [];

      // Handle item removal
      if (itemsToRemove.length > 0) {
        removedItemDetailsIds.push(...itemsToRemove.map(item => item.itemDetailsId));

        // Delete removed items from bot inventory
        await prisma.botInventory.deleteMany({
          where: {
            botId: validatedData.id,
            id: { in: itemsToRemove.map(item => Number(item.id)) }
          }
        });
      }

      // Find items we need to fetch details for (new items not in current inventory)
      const newItemNames = Object.keys(validatedData.inventory).filter(
        name => !currentItemsMap.has(name)
      );

      // Fetch details for new items only
      const newItemDetails = newItemNames.length > 0
        ? await prisma.itemDetails.findMany({
          where: { inGameName: { in: newItemNames } },
          select: { id: true, inGameName: true }
        })
        : [];

      // Create combined item details map
      const allItemDetailsMap = new Map<string, { id: string; inGameName: string }>();

      // Add existing items
      currentItemsMap.forEach(({ itemDetails }, name) => {
        allItemDetailsMap.set(name, itemDetails);
      });

      // Add new items
      newItemDetails.forEach(item => {
        allItemDetailsMap.set(item.inGameName, item);
      });

      // Process upserts for all received items
      const upsertPromises = [];
      const affectedItemDetailsIds = new Set<string>();

      for (const [inGameName, details] of Object.entries(validatedData.inventory)) {
        const itemDetails = allItemDetailsMap.get(inGameName);

        if (!itemDetails) {
          console.warn(`Item with inGameName ${inGameName} not found in database`);
          continue;
        }

        affectedItemDetailsIds.add(itemDetails.id);

        upsertPromises.push(
          prisma.botInventory.upsert({
            where: {
              botId_itemDetailsId: {
                botId: validatedData.id,
                itemDetailsId: itemDetails.id
              }
            },
            update: { quantity: details.quantity },
            create: {
              botId: validatedData.id,
              itemDetailsId: itemDetails.id,
              quantity: details.quantity
            }
          })
        );
      }

      // Execute all upserts in parallel
      await Promise.all(upsertPromises);

      // Update total quantities for all affected items (removed + updated/added)
      const allAffectedItemIds = [
        ...removedItemDetailsIds,
        ...Array.from(affectedItemDetailsIds)
      ];

      if (allAffectedItemIds.length > 0) {
        // Get current total quantities across all bots
        const [itemQuantities, removedItemQuantities] = await Promise.all([
          // Current quantities for updated/added items
          prisma.botInventory.groupBy({
            by: ['itemDetailsId'],
            where: { itemDetailsId: { in: Array.from(affectedItemDetailsIds) } },
            _sum: { quantity: true }
          }),
          // Remaining quantities for removed items (from other bots)
          removedItemDetailsIds.length > 0 ? prisma.botInventory.groupBy({
            by: ['itemDetailsId'],
            where: {
              itemDetailsId: { in: removedItemDetailsIds },
              botId: { not: validatedData.id }
            },
            _sum: { quantity: true }
          }) : []
        ]);

        // Create quantity maps
        const totalQuantities = new Map<string, number>();

        // Add quantities for updated/added items
        itemQuantities.forEach(item => {
          totalQuantities.set(item.itemDetailsId, item._sum?.quantity || 0);
        });

        // Add quantities for removed items (remaining in other bots)
        removedItemQuantities.forEach(item => {
          totalQuantities.set(item.itemDetailsId, item._sum?.quantity || 0);
        });

        // Batch update all affected items
        const updatePromises = allAffectedItemIds.map(itemId => {
          const totalQty = totalQuantities.get(itemId) || 0;
          return prisma.itemDetails.update({
            where: { id: itemId },
            data: {
              totalQuantity: totalQty,
              ...(availableQuantity && { availableQuantity: totalQty })
            }
          });
        });

        await Promise.all(updatePromises);
      }
    } catch (error) {
      console.error('Failed to sync bot inventory:', error);
      throw error;
    }
  },
};
