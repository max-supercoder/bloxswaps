/**
 * WebSocket handlers for bot communication
 * Handles direct bot-to-API communication via WebSocket protocol
 */

export * from './event-manager.js';
export * from './game-session-manager.js';
export * from './kick.js';
export * from './manager.js';
export * from './registry.js';

// Export specific types to avoid conflicts
export type { EventHandlerContext } from './types.js';

// Modern categorized event handlers
export * from './handlers/index.js';

// Schemas and utilities (specific exports to avoid conflicts)
export type {
    EventType, OnConnectMessage, PlayerJoinedMessage,
    PlayerLeftMessage, TradeAcceptRequestedMessage, TradeCancelledMessage, TradeCompletedMessage, TradeStartedMessage,
    TradeUpdatedMessage, WebSocketMessage
} from './schemas/index.js';

export { botCommunicationManager } from './utils/index.js';

