import { BotDatabaseService } from './services/bot.db.js';
import { AdbService } from './services/adb.js';
import { BotWebSocket } from '../types/connection.types.js';
import { validateBotConnection } from '../schemas/bot.schema.js';
// Import socials module but don't initialize it yet
import { initializeSocials } from './socials.js';

/**
 * Simplified Bot Manager - Handles bot connections and reconnections
 */
export class BotManager {
  private static instance: BotManager | null = null;
  private static checkInterval: NodeJS.Timeout | null = null;

  // Services
  private dbService: BotDatabaseService;
  private adbService: AdbService;

  // Active bot connections
  private activeBots: Map<string, BotWebSocket>;

  // Simple reconnection tracking
  private reconnecting = new Set<string>();
  private reconnectAttempts = new Map<string, number>();
  private lastReconnectTime = new Map<string, number>();

  // Configuration
  private maxReconnectAttempts = 5;
  private reconnectDelay = 30000; // 30 seconds between reconnect attempts
  private checkInterval = 30000;  // 30 seconds between periodic checks

  private constructor(activeBots: Map<string, BotWebSocket>) {
    this.dbService = new BotDatabaseService();
    this.adbService = new AdbService();
    this.activeBots = activeBots;

    // Start periodic check for disconnected bots
    this.startPeriodicCheck();

    // Start all bots
    this.startAllBots();
  }

  /**
   * Get the BotManager instance
   */
  public static getInstance(): BotManager {
    if (!BotManager.instance) {
      throw new Error('Bot manager not initialized');
    }
    return BotManager.instance;
  }

  /**
   * Initialize the BotManager
   * @param activeBots - The map of active bots
   */
  public static init(activeBots: Map<string, BotWebSocket>): void {
    if (BotManager.instance) return;

    BotManager.instance = new BotManager(activeBots);
    // Now that BotManager is initialized, we can initialize the socials module
    initializeSocials();
  }

  /**
   * Shutdown the BotManager
   */
  public static shutdown(): void {
    if (BotManager.checkInterval) {
      clearInterval(BotManager.checkInterval);
      BotManager.checkInterval = null;
    }
    BotManager.instance = null;
    console.log('Bot manager shut down');
  }

  /**
   * Public accessor for database service
   */
  public get db(): BotDatabaseService {
    return this.dbService;
  }

  /**
   * Public accessor for ADB service
   */
  public get adb(): AdbService {
    return this.adbService;
  }

  /**
   * Handle bot connection success
   * @param botId - The ID of the bot to handle connection for
   * @param ws - The WebSocket connection for the bot
   */
  public handleConnection(botId: string, ws?: BotWebSocket): void {
    // Clear reconnection state
    this.reconnecting.delete(botId);
    this.reconnectAttempts.delete(botId);

    // Set last reconnect time to now
    this.lastReconnectTime.set(botId, Date.now());

    // Update the activeBots map if a WebSocket is provided
    if (ws) {
      this.activeBots.set(botId, ws);
    } else if (!this.activeBots.has(botId)) {
      // If no WebSocket is provided but we're being told the bot is connected,
      // we need to wait for the WebSocket connection to be established
      console.log(`Bot ${botId} connection reported but WebSocket not yet available`);
    }
  }

  /**
   * Handle bot disconnection
   * @param botId - The ID of the bot to handle disconnection for
   */
  public handleDisconnection(botId: string): void {
    // Remove from active bots
    if (this.activeBots.has(botId)) {
      this.activeBots.delete(botId);
      console.log(`Bot ${botId} removed from active bots (Total active: ${this.activeBots.size})`);
    }

    // Keep reconnection state for the reconnection attempt
    console.log(`Bot ${botId} disconnected`);
  }

  /**
   * Start all bots from database
   */
  private async startAllBots(): Promise<void> {
    try {
      const bots = await this.dbService.getAllBots();
      console.log(`Found ${bots.length} bots in database`);

      // Process bots with a delay between each
      for (const bot of bots) {
        this.tryReconnect(bot.id);
        await new Promise(r => setTimeout(r, 5000)); // 5 second delay between bots
      }
    } catch (error) {
      console.error('Failed to start bots:', error);
    }
  }

  /**
   * Start periodic check
   */
  private startPeriodicCheck(): void {
    // Run initial check
    this.checkBots();

    // Set up interval
    BotManager.checkInterval = setInterval(() => {
      this.checkBots();
    }, this.checkInterval);
  }

  /**
   * Check all bots and reconnect if needed
   */
  private async checkBots(): Promise<void> {
    try {
      const bots = await this.dbService.getAllBots();

      for (const bot of bots) {
        // Skip if already connected
        if (this.activeBots.has(bot.id)) continue;

        // Skip if currently reconnecting
        if (this.reconnecting.has(bot.id)) continue;

        // Try to reconnect
        this.tryReconnect(bot.id);
      }
    } catch (error) {
      console.error('Error checking bots:', error);
    }
  }

  /**
   * Try to reconnect a bot
   * @param botId - The ID of the bot to reconnect
   * @returns True if the bot was successfully reconnected, false otherwise
   */
  public async tryReconnect(botId: string): Promise<boolean> {
    // Don't attempt if already reconnecting
    if (this.reconnecting.has(botId)) {
      console.log(`Bot ${botId} is already reconnecting`);
      return false;
    }

    // Check reconnect attempts
    const attempts = this.reconnectAttempts.get(botId) || 0;
    if (attempts >= this.maxReconnectAttempts) {
      console.warn(`Maximum reconnect attempts (${this.maxReconnectAttempts}) reached for bot ${botId}`);
      return false;
    }

    // Apply backoff delay based on attempt count
    const backoffDelay = Math.min(700000, this.reconnectDelay * Math.pow(2, attempts));

    // Check if we need to wait before next attempt
    const lastTime = this.lastReconnectTime.get(botId) || 0;
    const timeSinceLastAttempt = Date.now() - lastTime;

    if (timeSinceLastAttempt < backoffDelay) {
      const waitTimeSeconds = Math.ceil((backoffDelay - timeSinceLastAttempt) / 1000);
      console.log(`Waiting ${waitTimeSeconds}s before reconnecting bot ${botId}`);
      return false;
    }

    try {
      // Mark as reconnecting
      this.reconnecting.add(botId);
      this.lastReconnectTime.set(botId, Date.now());

      // Try to launch the bot
      const launched = await this.initializeBot(botId);

      if (launched) {
        // Wait for WebSocket connection (reasonable timeout, e.g., 30 seconds)
        const connectionTimeout = 30000;
        const connectionPromise = new Promise<boolean>(resolve => {
          const checkInterval = setInterval(() => {
            if (this.activeBots.has(botId)) {
              clearInterval(checkInterval);
              resolve(true);
            }
          }, 1000);
        });

        const timeoutPromise = new Promise<boolean>(resolve =>
          setTimeout(() => resolve(false), connectionTimeout)
        );

        const connected = await Promise.race([connectionPromise, timeoutPromise]);

        if (connected) {
          // Connection successful
          this.reconnectAttempts.delete(botId);
          return true;
        } else {
          // If we reach here, launching succeeded but WebSocket didn't connect
          console.log(`Bot ${botId} launched but WebSocket connection not established`);
          this.reconnectAttempts.set(botId, attempts + 1);
          return false;
        }
      } else {
        // Launch failed
        this.reconnectAttempts.set(botId, attempts + 1);
        return false;
      }
    } catch (error) {
      // Increment attempt counter on error
      this.reconnectAttempts.set(botId, attempts + 1);
      console.error(`Error during reconnect attempt for bot ${botId}:`, error);
      return false;
    } finally {
      // Clear reconnecting state regardless of outcome
      this.reconnecting.delete(botId);
    }
  }

  /**
   * Core reconnection logic
   * @param botId - The ID of the bot to reconnect
   * @returns True if the bot was successfully reconnected, false otherwise
   */
  private async initializeBot(botId: string): Promise<boolean> {
    // Get bot details
    const bot = await this.dbService.getBotById(botId);
    if (!bot) {
      console.error(`Bot ${botId} not found in database`);
      return false;
    }

    // Log attempt
    const attempts = this.reconnectAttempts.get(botId) || 0;
    console.log(`Reconnecting bot ${bot.name} (attempt ${attempts}/${this.maxReconnectAttempts})`);

    // Validate bot configuration
    const validationResult = validateBotConnection(bot);
    if (!validationResult.success) {
      console.error(`Bot ${bot.name} validation failed:`, validationResult.errors);
      return false;
    }

    // Extract validated data
    const { adbPort, placeId, linkCode } = validationResult.data;

    try {
      // Connect to device
      const connected = await this.adbService.connectToDevice(adbPort);
      if (!connected) {
        console.error(`Failed to connect to device for bot ${bot.name}`);
        return false;
      }

      // Push Lua script
      const luaPushed = await this.adbService.pushLuaScript(adbPort);
      if (!luaPushed) {
        console.error(`Failed to push Lua script for bot ${bot.name}`);
        return false;
      }

      // Launch Roblox
      const launched = await this.adbService.launchRoblox(adbPort, placeId, linkCode);
      if (!launched) {
        console.error(`Failed to launch Roblox for bot ${bot.name}`);
        return false;
      }

      return true;
    } catch (error) {
      console.error(`Error reconnecting bot ${bot.name}:`, error);
      return false;
    }
  }
}

// Helper functions for external access
export const getBotManager = (): BotManager => BotManager.getInstance();

export const attemptReconnect = async (botId: string): Promise<boolean> => {
  return getBotManager().tryReconnect(botId);
};

export const handleSuccessfulConnection = (botId: string, ws?: BotWebSocket): void => {
  getBotManager().handleConnection(botId, ws);
};
