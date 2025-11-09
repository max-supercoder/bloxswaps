/**
 * Unified communication module
 * Consolidates WebSocket and Socket.IO communication handlers and services
 */

// Shared services used by both communication protocols
export * from "./services/index.js";

// Protocol-specific handlers
export * as websocket from "./websocket/index.js";
export * as socketio from "./socketio/index.js";
