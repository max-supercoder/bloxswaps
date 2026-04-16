import type { BotWebSocket } from "../../../bot/src/common/types/connection.types";

/**
 * Create a mock BotWebSocket for event injection.
 * The simulation doesn't need real WS connections - events are injected
 * directly into EventManagerService.handleEvent().
 */
export function createMockWs(botId: string): BotWebSocket {
  return {
    id: botId,
    send: () => {},
    close: () => {},
    readyState: 1, // WebSocket.OPEN
    on: () => ({} as any),
    once: () => ({} as any),
    off: () => ({} as any),
    removeListener: () => ({} as any),
    addEventListener: () => {},
    removeEventListener: () => {},
    ping: () => {},
    pong: () => {},
    terminate: () => {},
  } as unknown as BotWebSocket;
}
