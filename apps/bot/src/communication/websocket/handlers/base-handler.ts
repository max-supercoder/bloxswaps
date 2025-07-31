import { BotWebSocket } from '../../../types/connection.types.js';
import { inventoryService } from '../../services/inventory.js';
import { tradeService } from '../../services/trade.js';
import { userService } from '../../services/user.js';
import { gameSessionManager } from '../game-session-manager.js';
import { KickManager } from '../kick.js';

/**
 * Context provided to all event handlers
 */
export interface EventContext {
  ws: BotWebSocket;
  botId: string;
  messageId?: string;
  
  // Services
  tradeService: typeof tradeService;
  inventoryService: typeof inventoryService;
  userService: typeof userService;
  gameSessionManager: typeof gameSessionManager;
  kickManager: KickManager;
}

/**
 * Base interface for all event handlers
 */
export interface EventHandler<TMessage = any> {
  /**
   * Handle the incoming event
   */
  handle(message: TMessage, context: EventContext): Promise<void>;
  
  /**
   * Optional validation before handling
   */
  validate?(message: TMessage, context: EventContext): Promise<boolean>;
  
  /**
   * Event name for logging/debugging
   */
  readonly eventName: string;
}

/**
 * Abstract base class for event handlers
 * Provides common functionality and structure
 */
export abstract class BaseEventHandler<TMessage = any> implements EventHandler<TMessage> {
  abstract readonly eventName: string;
  
  /**
   * Main handler method - must be implemented by subclasses
   */
  abstract handle(message: TMessage, context: EventContext): Promise<void>;
  
  /**
   * Optional validation - override if needed
   */
  async validate(message: TMessage, context: EventContext): Promise<boolean> {
    return true;
  }
  
  /**
   * Helper method for logging
   */
  protected log(level: 'info' | 'warn' | 'error', message: string, data?: any): void {
    const prefix = `[${this.eventName.toUpperCase()}]`;
    
    switch (level) {
      case 'info':
        console.log(`${prefix} ${message}`, data || '');
        break;
      case 'warn':
        console.warn(`${prefix} ${message}`, data || '');
        break;
      case 'error':
        console.error(`${prefix} ${message}`, data || '');
        break;
    }
  }
  
  /**
   * Helper method for error handling
   */
  protected async handleError(error: unknown, context: EventContext, customMessage?: string): Promise<void> {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const message = customMessage || `Error in ${this.eventName} handler`;
    
    this.log('error', `${message}: ${errorMessage}`, { 
      botId: context.botId, 
      messageId: context.messageId,
      error 
    });
  }
}
