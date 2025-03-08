
import { WebSocket } from 'ws';

export interface BotWebSocket extends WebSocket {
  isAlive: boolean;
  id: string;
  name?: string;
  isAuthenticated: boolean;
} 
