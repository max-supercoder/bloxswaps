
import { WebSocket } from 'ws';

export interface BotWebSocket extends WebSocket {
  id: string;
  name?: string;
  isAuthenticated: boolean;
} 
