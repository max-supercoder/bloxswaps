import { prisma, BotInventory } from '@bloxswaps/database';
import { BotInventorySchema, ItemDetailsSchema, UserInventorySchema } from '../../schemas/index.js';
import { userService } from './user.js';
import { z } from 'zod';
export const inventoryService = {

  /**
   * Bulk create or update item details without touching bot inventory
   * @param items Dictionary of item details to create or update
   * @returns Array of updated item details IDs
   */
  bulkUpsertItemDetails: async (items: Record<string, object>) => {
    try {
      // Convert dictionary to array with inGameName
      const itemsArray = Object.entries(items).map(([inGameName, details]) => ({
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
      return updatedItemIds;
    } catch (error) {
      console.error('Failed to update item details:', error);
      throw error;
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

  createInventoryRequest: async (userId: string) => {
    try {
      // First find the user
      const user = await userService.getUser(userId);
      // Create a new inventory request
      await prisma.inventoryRequest.create({
        data: {
          userId: user.id
        }
      });

      console.log(`Created inventory request for user ${userId}`);
      return true;
    } catch (error) {
      console.error('Failed to create user inventory request', { error });
      throw error;
    }
  },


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
          console.log(`Skipping non-existent item please update item details: ${inGameName}`);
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
      return { success: true, message: "Inventory updated successfully" };
    } catch (error) {
      console.error('Failed to update user inventory', { error });
      return { success: false, message: "Failed to update inventory" };
    }
  },

  /**
   * Update available quantities for items whose availability needs restoring (e.g., cancelled trade).
   * @param itemsToUpdate Array of objects containing itemDetailsId and quantity to increment.
   * @returns Object with success status and message
   */
  updateItemAvailability: async (itemsToUpdate: Array<{ itemDetailsId: string, quantity: number }>) => {
    console.log(`Starting updateItemAvailability for ${itemsToUpdate.length} items:`, itemsToUpdate);
    try {
      // For each item needing an update
      for (const item of itemsToUpdate) {
        // Increment available quantity by the specified amount
        const quantityChange = item.quantity;

        console.log(`Updating item ${item.itemDetailsId}, incrementing available quantity by ${quantityChange}`);

        // Update the available quantity in ItemDetails
        await prisma.itemDetails.update({
          where: { id: item.itemDetailsId },
          data: {
            availableQuantity: {
              increment: quantityChange
            }
          }
        });
        console.log(`Successfully updated item ${item.itemDetailsId}`);
      }

      const successMessage = `Updated availability for ${itemsToUpdate.length} items.`;
      console.log(successMessage);
      return {
        success: true,
        message: successMessage
      };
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
  syncBotInventory: async (data: BotInventory[]) => {
    try {
      const validatedData = BotInventorySchema.parse(data);

      // Format the inventory items here in the handler
      const formattedInventory = Object.entries(validatedData.inventory).map(([inGameName, details]) => ({
        inGameName,
        quantity: details.quantity
      }));

      // Load all relevant item details at once to reduce database queries
      const allItemNames = formattedInventory.map(item => item.inGameName);
      const itemDetailsMap = await prisma.itemDetails.findMany({
        where: {
          inGameName: {
            in: allItemNames
          }
        }
      }).then(items =>
        new Map(items.map(item => [item.inGameName, item]))
      );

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

      // Map to a simpler structure for comparison and create lookup maps
      const currentItemsMap = new Map(
        currentBotItems.map(item => [item.itemDetails.inGameName, {
          id: item.id,
          itemDetailsId: item.itemDetailsId,
          quantity: item.quantity
        }])
      );

      // Create a set of inGameNames from the received inventory for efficient lookup
      const receivedItemNames = new Set(allItemNames);

      // Find items that exist in DB but are not in the received inventory
      const missingItems = currentBotItems.filter(item =>
        !receivedItemNames.has(item.itemDetails.inGameName)
      );

      // Track updates for item details - we'll apply these in batches
      const itemDetailsToUpdate = [];
      let deletedCount = 0;

      // Handle missing items - they need to be removed
      if (missingItems.length > 0) {
        // Delete the items from this bot's inventory first
        const botInventoryIdsToDelete = missingItems.map(item => Number(item.id));
        if (botInventoryIdsToDelete.length > 0) {
          const result = await prisma.botInventory.deleteMany({
            where: {
              botId: validatedData.id,
              id: {
                in: botInventoryIdsToDelete
              }
            }
          });
          deletedCount = result.count;
          console.log(`Deleted ${deletedCount} items from bot ${validatedData.id}`);
        }

        // For removed items, we'll need to update their quantities in ItemDetails
        // First, get the total quantities across all bots for these removed items
        const itemDetailsIds = missingItems.map(item => item.itemDetailsId);

        if (itemDetailsIds.length > 0) {
          // Get summed quantities for each itemDetails across all other bots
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

          const remainingQuantitiesMap = new Map(
            itemsStillInInventory.map(item => [
              item.itemDetailsId,
              item._sum?.quantity || 0
            ])
          );

          // Queue updates for removed items
          for (const item of missingItems) {
            const itemDetailsId = item.itemDetailsId;
            const remainingQty = remainingQuantitiesMap.get(itemDetailsId) || 0;

            itemDetailsToUpdate.push({
              id: itemDetailsId,
              totalQuantity: remainingQty,
              availableQuantity: remainingQty
            });
          }
        }
      }

      // Now process the received inventory items
      let updatedCount = 0;
      const botInventoryOps = [];

      // First pass: prepare all upsert operations
      for (const item of formattedInventory) {
        const itemDetails = itemDetailsMap.get(item.inGameName);

        // Skip items that don't exist in ItemDetails
        if (!itemDetails) {
          console.warn(`Item with inGameName ${item.inGameName} not found in database`);
          continue;
        }

        // Queue the bot inventory update
        botInventoryOps.push(
          prisma.botInventory.upsert({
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
          })
        );

        // Calculate quantity changes for ItemDetails updates
        const currentItem = currentItemsMap.get(item.inGameName);
        const oldQuantity = currentItem ? currentItem.quantity : 0;
        const quantityChange = item.quantity - oldQuantity;

        if (quantityChange !== 0) {
          itemDetailsToUpdate.push({
            id: itemDetails.id,
            // We'll calculate and set the final values after getting total quantities
            _quantityChange: quantityChange
          });
        }
      }

      // Execute all bot inventory operations in parallel
      if (botInventoryOps.length > 0) {
        const results = await Promise.all(botInventoryOps);
        updatedCount = results.length;
      }

      // If we have any item details to update
      if (itemDetailsToUpdate.length > 0) {
        // Get the unique item details IDs
        const itemDetailIds = [...new Set(itemDetailsToUpdate.map(item => item.id))];

        // Get current item details for these items
        const currentItemDetails = await prisma.itemDetails.findMany({
          where: {
            id: { in: itemDetailIds }
          },
          select: {
            id: true,
            totalQuantity: true,
            availableQuantity: true
          }
        });

        const currentItemDetailsMap = new Map(
          currentItemDetails.map(item => [item.id, item])
        );

        // Prepare the final update operations
        const updateOps = [];

        for (const item of itemDetailsToUpdate) {
          const id = item.id;

          if (item._quantityChange !== undefined) {
            // This is an item that was added or updated
            const currentDetails = currentItemDetailsMap.get(id);

            if (currentDetails) {
              updateOps.push(
                prisma.itemDetails.update({
                  where: { id },
                  data: {
                    totalQuantity: {
                      increment: item._quantityChange
                    },
                    availableQuantity: {
                      increment: item._quantityChange
                    }
                  }
                })
              );
            }
          } else {
            // This is an item that was removed or had a direct quantity set
            updateOps.push(
              prisma.itemDetails.update({
                where: { id },
                data: {
                  totalQuantity: item.totalQuantity,
                  availableQuantity: item.availableQuantity
                }
              })
            );
          }
        }

        // Execute all item details updates in parallel
        if (updateOps.length > 0) {
          await Promise.all(updateOps);
          console.log(`Updated quantities for ${updateOps.length} affected items`);
        }
      }
      console.log(`Inventory sync complete: ${updatedCount} items updated, ${deletedCount} items deleted`);
    } catch (error) {
      console.error('Failed to sync bot inventory:', error);
      throw error;
    }
  },
};
