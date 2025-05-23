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
  updateItemAvailability: async (tradeId: string, status: TradeStatus, itemsToUpdate: Array<{ itemDetailsId: string, quantity: number }>) => {
    try {
      // Update the trade status
      await prisma.trade.update({
        where: { id: tradeId },
        data: { status }
      });

      // For each item needing an update
      for (const item of itemsToUpdate) {
        // Increment available quantity by the specified amount
        const quantityChange = item.quantity;

        // Update the available quantity in ItemDetails
        await prisma.itemDetails.update({
          where: { id: item.itemDetailsId },
          data: {
            availableQuantity: {
              increment: quantityChange
            }
          }
        });
      }
    } catch (error) {
      console.error(`Error updating item availability:`, { error, itemsToUpdate });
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

      // Format the inventory items here in the handler
      const formattedInventory = Object.entries(validatedData.inventory).map(([inGameName, details]) => ({
        inGameName,
        quantity: details.quantity
      }));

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

      // Map to a simpler structure for comparison
      const mappedItems = currentBotItems.map(item => ({
        inGameName: item.itemDetails.inGameName,
        id: item.id,
        itemDetailsId: item.itemDetailsId,
        quantity: item.quantity
      }));

      // Create a set of inGameNames from the received inventory for efficient lookup
      const receivedItemNames = new Set(formattedInventory.map(item => item.inGameName));

      // Find items that exist in DB but are not in the received inventory
      const missingItems = mappedItems.filter(item => !receivedItemNames.has(item.inGameName));

      // Define itemDetailsIds outside the if block to fix scope issue
      const itemDetailsIds: string[] = [];

      if (missingItems.length > 0) {
        // Get list of itemDetailsIds to check and update
        itemDetailsIds.push(...missingItems.map(item => item.itemDetailsId));

        // Delete the items from this bot's inventory first
        const botInventoryIdsToDelete = missingItems.map(item => Number(item.id));
        if (botInventoryIdsToDelete.length > 0) {
          await prisma.botInventory.deleteMany({
            where: {
              botId: validatedData.id,
              id: {
                in: botInventoryIdsToDelete
              }
            }
          });
        }

        // For each removed item, check if it exists in any other bot's inventory
        if (itemDetailsIds.length > 0) {
          // Check which items still exist in other bots' inventories
          const itemsStillInInventory = await prisma.botInventory.groupBy({
            by: ['itemDetailsId'],
            where: {
              itemDetailsId: { in: itemDetailsIds },
              botId: { not: validatedData.id } // Check other bots, not this one
            },
            _sum: {
              quantity: true
            }
          });

          // Create maps for quick lookups
          const remainingQuantities = new Map(
            itemsStillInInventory.map(item => [
              item.itemDetailsId,
              item._sum?.quantity || 0
            ])
          );

          // Update each item's quantities based on whether it exists elsewhere
          for (const itemDetailsId of itemDetailsIds) {
            const remainingQty = remainingQuantities.get(itemDetailsId) || 0;

            await prisma.itemDetails.update({
              where: { id: itemDetailsId },
              data: {
                totalQuantity: remainingQty,
                ...(availableQuantity && { availableQuantity: remainingQty })
              }
            });
          }

        }
      }

      // Process all received items - update or create as needed
      const updatedItemIds = new Set<string>();

      for (const item of formattedInventory) {
        // Find the item details by inGameName
        const itemDetails = await prisma.itemDetails.findUnique({
          where: { inGameName: item.inGameName },
          select: { id: true }
        });

        // If item doesn't exist in ItemDetails, log and skip
        if (!itemDetails) {
          console.warn(`Item with inGameName ${item.inGameName} not found in database`);
          continue;
        }

        // Add the item's details ID to the updated IDs set
        updatedItemIds.add(itemDetails.id);

        // Use a single upsert operation to update or create
        const result = await prisma.botInventory.upsert({
          where: {
            botId_itemDetailsId: {
              botId: validatedData.id,
              itemDetailsId: itemDetails.id
            }
          },
          update: {
            quantity: item.quantity
          },
          create: {
            botId: validatedData.id,
            itemDetailsId: itemDetails.id,
            quantity: item.quantity
          }
        });

        // Get all itemDetailsIds affected (both removed and updated/added)
        const allAffectedItemIds = [...itemDetailsIds, ...Array.from(updatedItemIds)];

        if (allAffectedItemIds.length > 0) {
          // Get current quantities across all bots for these items
          const itemQuantities = await prisma.botInventory.groupBy({
            by: ['itemDetailsId'],
            where: {
              itemDetailsId: { in: allAffectedItemIds }
            },
            _sum: {
              quantity: true
            }
          });

          // Create a map for quick lookups
          const totalQuantities = new Map(
            itemQuantities.map(item => [
              item.itemDetailsId,
              item._sum?.quantity || 0
            ])
          );

          // Update all affected items at once
          for (const itemId of allAffectedItemIds) {
            const totalQty = totalQuantities.get(itemId) || 0;
            await prisma.itemDetails.update({
              where: { id: itemId },
              data: {
                totalQuantity: totalQty,
                ...(availableQuantity && { availableQuantity: totalQty })
              }
            });
          }
        }
      }
    } catch (error) {
      console.error('Failed to sync bot inventory:', error);
      throw error;
    }
  },
};
