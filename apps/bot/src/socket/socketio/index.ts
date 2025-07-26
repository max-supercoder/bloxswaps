import { Server as SocketIOServer } from 'socket.io';
import { IOManager } from './manager.js';

/**
 * Socket.IO module for admin/web interface communication
 * Handles real-time communication between admin panel and server
 */

export { IOManager } from './manager.js';
export * from './handlers/index.js';
export * from './services/index.js';
export * from './utils/index.js';

/**
 * Initialize Socket.IO server with admin interface handlers
 * @param io Socket.IO server instance
 * @returns IOManager instance
 */
export function initializeSocketIO(io: SocketIOServer): IOManager {
    return new IOManager(io);
}
