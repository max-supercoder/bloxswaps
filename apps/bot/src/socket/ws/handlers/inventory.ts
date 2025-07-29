import { EventHandler } from './types.js';

/**
 * WebSocket inventory handler for bot communication
 * Separate from Socket.IO inventory handler which is for admin/web interface
 */
export const inventoryHandler: EventHandler = {
  name: 'inventory',
  
  events: {
    // Note: Inventory events are handled via Socket.IO for admin interface
    // Bot doesn't send inventory events via WebSocket
  } as any // Type assertion needed due to Record constraint
};
