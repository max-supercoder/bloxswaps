/**
 * Bot Inventory Service
 * Handles operations related to managing and retrieving the game bot's inventory
 */

import { prisma } from '@bloxswaps/database';
import {
  BaseItemSchema,
  BotInventorySchema
} from '../../schemas/index.js';
import { BaseItem } from '../../types/structure.types.js';


export const inventoryService = {
  /**
   * Update total quantities for specified items or all items if no IDs provided
   * @param itemIds Optional array of item IDs to update
   * @return Object with success status and message
   */
  updateTotalQuantities: async (itemIds?: string[]) => {
    try {
      // Use a more efficient approach to avoid deadlocks
      if (itemIds && itemIds.length > 0) {
        // Process items in batches to reduce lock contention
        const batchSize = 10;
        for (let i = 0; i < itemIds.length; i += batchSize) {
          const batch = itemIds.slice(i, i + batchSize);

          // Get the sum of quantities for each item in this batch
          const itemQuantities = await prisma.botInventory.groupBy({
            by: ['itemDetailsId'],
            where: {
              itemDetailsId: {
                in: batch
              }
            },
            _sum: {
              quantity: true
            }
          });

          // Update each item with its total quantity
          for (const item of itemQuantities) {
            await prisma.itemDetails.update({
              where: { id: item.itemDetailsId },
              data: { totalQuantity: item._sum?.quantity || 0 }
            });
          }

          // Handle items that might not have any inventory entries
          const processedIds = itemQuantities.map(item => item.itemDetailsId);
          const missingIds = batch.filter(id => !processedIds.includes(id));

          if (missingIds.length > 0) {
            await prisma.itemDetails.updateMany({
              where: { id: { in: missingIds } },
              data: { totalQuantity: 0 }
            });
          }
        }
      } else {
        // If no specific items are provided, update all items
        // Get all unique item IDs from inventory
        const itemIds = await prisma.botInventory.groupBy({
          by: ['itemDetailsId'],
        });

        // Update each item's total quantity
        for (const { itemDetailsId } of itemIds) {
          const total = await prisma.botInventory.aggregate({
            where: { itemDetailsId },
            _sum: { quantity: true }
          });

          await prisma.itemDetails.update({
            where: { id: itemDetailsId },
            data: { totalQuantity: total._sum?.quantity || 0 }
          });
        }

        // Set totalQuantity to 0 for any items that don't have inventory entries
        const allItemDetailsIds = itemIds.map(item => item.itemDetailsId);

        await prisma.itemDetails.updateMany({
          where: {
            id: { notIn: allItemDetailsIds as string[] }
          },
          data: { totalQuantity: 0 }
        });
      }

      return { success: true, message: "Total quantities updated successfully" };
    } catch (error) {
      console.error('Failed to update total quantities:', error);
      throw error;
    }
  },

  /**
   * Bulk create or update item details without touching bot inventory
   * @param items Array of item details to create or update
   * @param updateTotals Whether to update total quantities after operation (defaults to true)
   * @returns Array of updated item details
   */
  bulkUpsertItemDetails: async (items: unknown[], updateTotals = true) => {
    try {
      const validatedItems = items.map(item => BaseItemSchema.parse(item)) as BaseItem[];
      const updatedItemIds: string[] = [];

      // First create/update the items with valid items only
      const validItems = validatedItems.filter(item => !!item.inGameName);

      // Prepare data for createMany with all required fields
      const createData = validItems.map(({ quantity, totalQuantity, ...item }) => ({
        inGameName: item.inGameName,
        displayName: item.displayName || "",
        category: item.category,
        assetId: item.assetId || "",
        // Only include optional fields if they exist
        ...(item.rarity ? { rarity: item.rarity } : {})
      }));

      await prisma.itemDetails.createMany({
        data: createData,
        skipDuplicates: true
      });

      // Then update each item individually to handle existing items
      const updatePromises = validItems.map(async ({ quantity, ...item }) => {
        const updateData: any = {
          displayName: item.displayName || "",
          category: item.category,
          assetId: item.assetId || ""
        };

        // Only include optional fields if they exist
        if (item.rarity) {
          updateData.rarity = item.rarity;
        }

        // If totalQuantity is provided and updateTotals is true, update it directly
        if (updateTotals && item.totalQuantity !== undefined) {
          updateData.totalQuantity = item.totalQuantity;
        }

        const updatedItem = await prisma.itemDetails.update({
          where: { inGameName: item.inGameName },
          data: updateData
        });

        updatedItemIds.push(updatedItem.id);
        return updatedItem;
      });

      await Promise.all(updatePromises);

      // If updateTotals is true but no totalQuantity was provided, recalculate
      // Do this AFTER the transaction completes to avoid deadlocks
      if (updateTotals && validatedItems.some(item => item.totalQuantity === undefined)) {
        // Use setTimeout to ensure this runs after the current execution context
        setTimeout(() => {
          inventoryService.updateTotalQuantities(updatedItemIds)
            .catch((err: Error) => console.error('Error in delayed recalculation:', err));
        }, 100);
      }

      return updatedItemIds;
    } catch (error) {
      console.error('Failed to upsert item details:', error);
      throw error;
    }
  },

  /**
   * Sync bot inventory quantities using inGameName and botId
   * @param items Array of items with inGameName, quantity, and botId
   * @param updateTotals Whether to update total quantities after syncing (defaults to true)
   * @returns Array of updated inventory items
   */
  updateBotInventory: async (items: unknown[], updateTotals = true) => {
    try {
      const validatedItems = items.map(item => BotInventorySchema.parse(item));
      const updatedItemIds = new Set<string>();

      const results = await prisma.$transaction(async (tx) => {
        const transactionResults = [];

        for (const { id, name, inventory } of validatedItems) {
          const bot = await tx.bot.upsert({
            where: { id },
            create: { id, name: name },
            update: { ...(name ? { name } : {}) }
          });

          const currentInventory = new Set(
            inventory.map(item => item.inGameName)
          );

          for (const inventoryItem of inventory) {
            const itemDetail = await tx.itemDetails.upsert({
              where: { inGameName: inventoryItem.inGameName },
              update: { category: inventoryItem.category },
              create: {
                inGameName: inventoryItem.inGameName,
                category: inventoryItem.category,
                assetId: "", // Required field
                displayName: "" // Required in schema but can be empty
              }
            });

            // Add this item to the set of updated item IDs
            updatedItemIds.add(itemDetail.id);

            // In the centralized schema, there's no composite key
            // We need to find the inventory by its components
            const existingInventory = await tx.botInventory.findFirst({
              where: {
                botId: bot.id,
                itemDetailsId: itemDetail.id
              }
            });

            let botInventory;
            if (existingInventory) {
              // If it exists, update it
              botInventory = await tx.botInventory.update({
                where: { id: existingInventory.id },
                data: { quantity: inventoryItem.quantity }
              });
            } else {
              // If it doesn't exist, create it
              botInventory = await tx.botInventory.create({
                data: {
                  botId: bot.id,
                  itemDetailsId: itemDetail.id,
                  quantity: inventoryItem.quantity
                }
              });
            }

            transactionResults.push(botInventory);
          }

          // Find any item that was previously in the bot's inventory but is no longer present
          // and set its quantity to 0
          const itemsToZero = await tx.botInventory.findMany({
            where: {
              botId: bot.id,
              itemDetails: {
                inGameName: {
                  notIn: Array.from(currentInventory)
                }
              }
            },
            select: {
              itemDetailsId: true
            }
          });

          // Add these items to the set of updated item IDs
          for (const item of itemsToZero) {
            if (item.itemDetailsId) {
              updatedItemIds.add(item.itemDetailsId);
            }
          }

          await tx.botInventory.updateMany({
            where: {
              botId: bot.id,
              itemDetails: {
                inGameName: {
                  notIn: Array.from(currentInventory)
                }
              }
            },
            data: { quantity: 0 }
          });
        }

        return transactionResults;
      });

      // Update total quantities for all updated items
      if (updateTotals && updatedItemIds.size > 0) {
        await inventoryService.updateTotalQuantities(Array.from(updatedItemIds));
      }

      return results;
    } catch (error) {
      console.error('Failed to update bot inventory:', error);
      throw error;
    }
  },

  /**
   * Get all bots with their inventory details
   * @returns Array of bots with detailed inventory
   */
  getBotsWithInventory: async () => {
    try {
      const bots = await prisma.bot.findMany({
        include: {
          inventories: {
            include: {
              itemDetails: true
            }
          }
        }
      });

      // Format the response to match the expected structure
      return bots.map(bot => ({
        id: bot.id,
        name: bot.name,
        inventory: bot.inventories.map(inv => ({
          inGameName: inv.itemDetails.inGameName,
          category: inv.itemDetails.category,
          quantity: inv.quantity
        }))
      }));
    } catch (error) {
      console.error('Failed to get bots with inventory:', error);
      throw error;
    }
  },

  /**
   * Set user inventory
   * @param userId User ID
   * @param inventory Array of inventory items
   */
  /*
  setUserInventory: async (userId: string, inventory: BaseItem[]) => {
    try {
      const validatedItems = inventory.map(item => BaseItemSchema.parse(item)) as BaseItem[];

      // First, find or create the user inventory
      const userInventory = await prisma.userInventory.upsert({
        where: { id: userId },
        create: { id: userId, user: { connect: { id: userId } } },
        update: {}
      });

      // Clear existing inventory items
      await prisma.itemDetails.updateMany({
        where: { userInventoryId: userInventory.id },
        data: { userInventoryId: null }
      });

      // Add new items to user inventory
      for (const item of validatedItems) {
        const itemDetail = await prisma.itemDetails.findUnique({
          where: { inGameName: item.inGameName }
        });

        if (itemDetail) {
          await prisma.itemDetails.update({
            where: { id: itemDetail.id },
            data: { userInventoryId: userInventory.id }
          });
        }
      }

      return { success: true, message: "User inventory updated successfully" };
    } catch (error) {
      console.error('Failed to set user inventory:', error);
      throw error;
    }
  },
  */

  /**
   * Update available quantities for items in a trade
   * @param tradeId The ID of the trade
   * @param action The action being performed: 'reserve' (new trade), 'complete' (keep reserved), or 'cancel' (return to available)
   * @returns Object with success status and message
   */
  updateItemAvailability: async (tradeId: number, action: 'reserve' | 'complete' | 'cancel') => {
    try {
      // Get the trade with its items
      const trade = await prisma.trade.findUnique({
        where: { id: tradeId },
        include: {
          items: {
            include: {
              itemDetails: true
            }
          }
        }
      });

      if (!trade) {
        console.error(`Trade ${tradeId} not found`);
        return { success: false, message: "Trade not found" };
      }

      // For each item in the trade
      for (const tradeItem of trade.items) {
        // Determine how to adjust the quantity based on the action
        let quantityChange = 0;

        switch (action) {
          case 'reserve':
            // When creating a trade, decrease available quantity
            quantityChange = -tradeItem.quantity;
            break;
          case 'cancel':
            // When cancelling a trade, increase available quantity (return items)
            quantityChange = tradeItem.quantity;
            break;
          case 'complete':
            // When completing a trade, keep available quantity decreased (items are gone)
            // No change needed
            continue;
        }

        // Only update if there's a change to make
        if (quantityChange !== 0) {
          await prisma.itemDetails.update({
            where: { id: tradeItem.itemDetailsId },
            data: {
              availableQuantity: {
                increment: quantityChange
              }
            }
          });
        }
      }

      return {
        success: true,
        message: action === 'reserve'
          ? "Items reserved successfully"
          : action === 'cancel'
            ? "Items returned to available inventory"
            : "Trade completed successfully"
      };
    } catch (error) {
      console.error(`Error ${action} item availability:`, error);
      throw error;
    }
  }
};
