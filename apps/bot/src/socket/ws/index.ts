import { WebSocketServer } from 'ws';
import { WSManager } from './manager.js';

/**
 * WebSocket module for bot communication
 * Handles real-time communication between bots and the server
 */

export { WSManager } from './manager.js';
export * from './handlers/index.js';
export * from './services/index.js';
export * from './utils/index.js';

/**
 * Initialize WebSocket server with bot communication handlers
 * @param wss WebSocket server instance
 * @returns WSManager instance
 */
export function initializeWebSocket(wss: WebSocketServer): WSManager {
    return new WSManager(wss);
}
