import { PrismaClient } from '@prisma/client';
import { BotDatabaseService } from './db.service.js';
import { AdbService } from './adb.service.js';
import { BotWebSocket } from '../types/connection.types.js';
import { Bot } from '../types/structure.types.js';
import { validateBotConnection } from '../schemas/bot.schema.js';

/**
 * Manages bot connections and reconnections
 */
export class BotManager {
  private static instance: BotManager | null = null;
  private static periodicCheckInterval: NodeJS.Timeout | null = null;

  public static dbService: BotDatabaseService;
  public static adbService: AdbService;
  private reconnectAttempts: Map<string, number> = new Map();
  private maxReconnectAttempts = 5;
  private activeBots: Map<string, BotWebSocket>;
  private connectionTimeout = 60000; // 60 seconds to complete connection

  // Add tracking for bots in the connection process
  private connectingBots: Map<string, number> = new Map();

  private constructor(prisma: PrismaClient, activeBots: Map<string, BotWebSocket>) {
    BotManager.dbService = new BotDatabaseService(prisma);
    BotManager.adbService = new AdbService();
    this.activeBots = activeBots;

    // Start all bots from database on initialization
    this.startAllBotsFromDb().catch(error => {
      console.error('Failed to start bots from database:', error);
    });
  }

  /**
   * Initialize the bot manager
   * @param prisma The Prisma client instance
   * @param activeBots The map of active bot connections
   */
  public static init(prisma: PrismaClient, activeBots: Map<string, BotWebSocket>): void {
    if (BotManager.instance) {
      console.log('Bot manager already initialized');
      return;
    }
    
    BotManager.instance = new BotManager(prisma, activeBots);
    
    // Start periodic check for disconnected bots - check every 30 seconds
    BotManager.periodicCheckInterval = BotManager.instance.startPeriodicCheck(30000);
    
    console.log('Bot manager initialized');
  }

  /**
   * Shut down the bot manager and clean up resources
   */
  public static shutdown(): void {
    if (BotManager.periodicCheckInterval) {
      clearInterval(BotManager.periodicCheckInterval);
      BotManager.periodicCheckInterval = null;
    }
    
    BotManager.instance = null;
    console.log('Bot manager shut down');
  }

  /**
   * Attempt to reconnect a bot
   * @param botId The ID of the bot to reconnect
   * @returns Promise resolving to true if reconnection was initiated, false otherwise
   */
  public static async attemptReconnect(botId: string): Promise<boolean> {
    if (!BotManager.instance) {
      throw new Error('Bot manager not initialized');
    }
    return BotManager.instance.attemptReconnect(botId);
  }

  /**
   * Handle successful bot connection
   * @param botId The ID of the bot that connected successfully
   */
  public static handleSuccessfulConnection(botId: string): void {
    if (!BotManager.instance) {
      throw new Error('Bot manager not initialized');
    }
    
    // Reset reconnect attempts when a bot connects successfully
    BotManager.instance.reconnectAttempts.delete(botId);
    
    // Clear connecting state
    BotManager.instance.connectingBots.delete(botId);
    
    // Log successful connection
    console.log(`Bot ${botId} successfully connected`);
  }

  /**
   * Start all bots from database
   * This should be called on server startup
   */
  private async startAllBotsFromDb(): Promise<void> {
    try {
      const bots = await BotManager.dbService.getAllBots();
      console.log(`Found ${bots.length} bots in database`);
      
      for (const bot of bots) {
          
        const started = await this.attemptReconnect(bot.id);
        if (started) {
          console.log(`Successfully started bot ${bot.name}`);
        }
      }
    } catch (error) {
      console.error('Error starting bots from database:', error);
    }
  }

  /**
   * Core reconnection logic - attempts to reconnect a bot
   * @param botId The ID of the bot to reconnect
   * @returns Promise resolving to true if reconnection was initiated, false otherwise
   */
  private async attemptReconnect(botId: string): Promise<boolean> {
    // Get bot details from database
    const bot = await BotManager.dbService.getBotById(botId);
    if (!bot) {
      console.error(`Bot ${botId} not found in database for reconnection`);
      return false;
    }

    // Check if bot is already connected
    if (this.activeBots.has(botId)) {
      console.log(`Bot ${bot.name} is already connected`);
      this.reconnectAttempts.delete(botId);
      return true;
    }

    // Validate bot configuration using Zod schema
    const validationResult = validateBotConnection(bot);
    if (!validationResult.success) {
      console.error(`Bot ${bot.name} configuration validation failed:`, validationResult.errors);
      return false;
    }

    // At this point TypeScript knows validationResult is a success result
    // and validationResult.data is properly typed
    const { port, game, placeId, accessCode } = validationResult.data;

    // Connect to the device
    const connected = await BotManager.adbService.connectToDevice(port);
    if (!connected) {
      console.error(`Failed to connect to device for bot ${bot.name}`);
      return false;
    }

    // Push the appropriate Lua file
    const luaPushed = await BotManager.adbService.pushLuaScript(port, game);
    if (!luaPushed) {
      console.error(`Failed to push Lua file for bot ${bot.name}`);
      return false;
    }

    // Launch Roblox
    const launched = await BotManager.adbService.launchRoblox(port, placeId, accessCode);
    if (!launched) {
      console.error(`Failed to launch Roblox for bot ${bot.name}`);
      return false;
    }
    return true;
  }

  /**
   * Check if all bots are connected and reconnect if necessary
   */
  private async checkAllBots(): Promise<void> {
    try {
      // Get all bots from database
      const bots = await BotManager.dbService.getAllBots() as Bot[];
      
      // Check for bots that should be connected but aren't
      for (const bot of bots) {
        // Skip bots that are already connected
        if (this.activeBots.has(bot.id)) {
          // Bot is connected, clear any connecting state
          this.connectingBots.delete(bot.id);
          continue;
        }
        
        // Check if bot is in connecting state
        const connectingTimestamp = this.connectingBots.get(bot.id);
        if (connectingTimestamp) {
          const elapsedTime = Date.now() - connectingTimestamp;
          
          // If connecting for too long, consider it failed and retry
          if (elapsedTime > this.connectionTimeout) {
            console.warn(`Bot ${bot.name} connection attempt timed out after ${elapsedTime/1000}s, resetting state`);
            this.connectingBots.delete(bot.id);
          } else {
            // Bot is still in connecting process, skip
            console.log(`Bot ${bot.name} is still connecting (${Math.round(elapsedTime/1000)}s), skipping reconnect check`);
            continue;
          }
        }
        
        // Check if reconnection is already in progress
        const lastAttempt = this.reconnectAttempts.get(bot.id);
        const currentAttemptCount = lastAttempt || 0;
        
        // Only attempt reconnect if we haven't exceeded max attempts
        if (currentAttemptCount < this.maxReconnectAttempts) {
          // Log with clearer message including attempt count
          console.log(`Bot ${bot.name} is not connected in periodic check, reconnect attempt ${currentAttemptCount + 1}/${this.maxReconnectAttempts}`);
          
          // Update reconnect attempts counter
          this.reconnectAttempts.set(bot.id, currentAttemptCount + 1);
          
          // Mark bot as connecting
          this.connectingBots.set(bot.id, Date.now());
          
          // Try to reconnect
          const success = await this.attemptReconnect(bot.id);
          
          if (success) {
            // If successful, reset the attempts counter
            this.reconnectAttempts.delete(bot.id);
            
            // Keep connecting state until bot fully authenticates
            // The activeBots check above will clear it when connected
          } else {
            // If unsuccessful, clear connecting state
            this.connectingBots.delete(bot.id);
            console.error(`Failed to reconnect bot ${bot.name} (attempt ${currentAttemptCount + 1}/${this.maxReconnectAttempts})`);
          }
        } else {
          console.warn(`Maximum reconnect attempts (${this.maxReconnectAttempts}) reached for bot ${bot.name}. Manual restart required.`);
        }
      }
    } catch (error) {
      console.error('Error checking bot statuses:', error);
    }
  }

  /**
   * Start periodic check for disconnected bots
   * @param interval The interval in milliseconds
   */
  private startPeriodicCheck(interval = this.connectionTimeout): NodeJS.Timeout {
    console.log(`Starting periodic bot check every ${interval}ms`);
    
    // Initial check
    this.checkAllBots().catch(error => {
      console.error('Error in initial bot check:', error);
    });
    
    return setInterval(() => {
      this.checkAllBots().catch(error => {
        console.error('Error in periodic bot check:', error);
      });
    }, interval);
  }
}

export const {
  handleSuccessfulConnection,
  attemptReconnect
} = BotManager;
