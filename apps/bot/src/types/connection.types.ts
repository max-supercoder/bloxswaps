import { WebSocket } from "ws";

export interface BotWebSocket extends WebSocket {
  id: string; // Bot ID
  name?: string; // Bot Name
  isAuthenticated: boolean;
}
