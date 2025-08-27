/**
 * WebSocket Event Handlers
 * 
 * Modern, categorized event handling system:
 * - connection/ - Bot connection and authentication events
 * - trade/ - All trade-related events (started, updated, completed, etc.)
 * - player/ - Player join/leave events
 * 
 * Each handler is a focused class that handles a single event type.
 * This makes the code more maintainable and easier for newcomers to understand.
 */

// Base handler and types
export * from './base-handler.js';

// Categorized handlers
export * from './connection/index.js';
export * from './trade/index.js';
export * from './player/index.js';
