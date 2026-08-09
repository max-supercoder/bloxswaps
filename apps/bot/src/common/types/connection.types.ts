import type { WebSocket } from "ws";

export interface BotWebSocket extends WebSocket {
  id: string;
  name?: string;
  isAuthenticated: boolean;
  missedPongs: number;
  // Stamped by the gateway's pong handler — absent until the socket answers its first ping.
  lastPongAt?: number;
}
