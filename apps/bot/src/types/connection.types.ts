import { BotType } from '@bloxswaps/database';
import { WebSocket } from 'ws';

export interface BotWebSocket extends WebSocket {
  id: string;
  name?: string;
  isAuthenticated: boolean;
}

export interface BotsRegistry {
  [botId: string]: {
    type: BotType;
    linkCode: string;
    assignedPlayerId?: string;
  };
}