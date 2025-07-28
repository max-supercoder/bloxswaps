import { SetUserInventoryMessage, SyncBotInventoryMessage, UpdateItemDetailsMessage } from '../schemas/index.js';
import { inventoryService } from '../services/inventory.js';
import { EventHandler, EventHandlerContext } from './types.js';

/**
 * WebSocket inventory handler for bot communication
 * Separate from Socket.IO inventory handler which is for admin/web interface
 */
export const inventoryHandler: EventHandler = {
  name: 'inventory',
  
  events: {
    update_item_details: async (message: UpdateItemDetailsMessage, _context: EventHandlerContext) => {
      await inventoryService.storeItemDetails(message);
    },

    set_user_inventory: async (message: SetUserInventoryMessage, context: EventHandlerContext) => {
      const result = await inventoryService.updateUserInventory(message);
      const userActiveTrade = await context.tradeService.getUserTrade(message.userId);
      if (result.success && message.kick && (!userActiveTrade || !userActiveTrade.hasTrade)) {
        console.log(`[KICK] Queuing kick for user ${message.userId} because their inventory synced ${message.kick}`);
        // Add delay before queuing the kick
        setTimeout(async () => {
          await context.kickManager.queueKickOperation(message.userId, context.senderId, `Inventory synced: ${message.kick}`);
        }, 3000);
      }
    },

    sync_bot_inventory: async (message: SyncBotInventoryMessage, _context: EventHandlerContext) => {
      await inventoryService.syncBotInventory(message as any);
    }
  } as any // Type assertion needed due to Record constraint
};
