import { BOT_CONNECTION_TIMEOUT_DURATION } from "../../constants/bot.constants.js";
import { validateBotConnection } from "../../schemas/bot/bot.schema.js";
import { BotWebSocket } from "../../types/connection.types.js";

import { AdbService } from "./adb.js";
import { BotDatabaseService } from "./bot.db.js";
import { MessagingService } from "./messaging.js";
// Import socials module but don't initialize it yet

/**
 * Simplified Bot Manager - Handles bot connections and reconnections
 */
export class BotManager {
  private static instance: BotManager | null = null;
  private static checkInterval: NodeJS.Timeout | null = null;

  // Services
  private dbService: BotDatabaseService;
  private adbService: AdbService;
  private messagingService: MessagingService;

  // Active bot connections
  private activeBots: Map<string, BotWebSocket>;

  // Simple reconnection tracking
  private reconnecting = new Set<string>();
  private reconnectAttempts = new Map<string, number>();
  private lastReconnectTime = new Map<string, number>();

  // Configuration
  private maxReconnectAttempts = 5;
  private reconnectDelay = 30000; // 30 seconds between reconnect attempts
  private checkInterval = 30000; // 30 seconds between periodic checks

  constructor(activeBots: Map<string, BotWebSocket>) {
    this.dbService = new BotDatabaseService();
    this.adbService = new AdbService();
    this.messagingService = MessagingService.getInstance();
    this.activeBots = activeBots;

    // Start periodic check for disconnected bots
    this.startPeriodicCheck();

    // Start all bots
    this.startAllBots();
  }

  /**
   * Initialize the BotManager
   * @param activeBots - The map of active bots
   */
  public static init(activeBots: Map<string, BotWebSocket>): void {
    if (BotManager.instance) return;

    BotManager.instance = new BotManager(activeBots);
    // Now that BotManager is initialized, we can initialize the socials module
    // initializeSocials();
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
    console.log("Bot manager shut down");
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
   * Public accessor for messaging service
   */
  public get messaging(): MessagingService {
    return this.messagingService;
  }

  /**
   * Handle bot connection success
   * @param botId - The ID of the bot to handle connection for
   * @param ws - The WebSocket connection for the bot
   */
  public handleConnection(botId: string, ws?: BotWebSocket): void {
    console.log(`[HANDLE_CONNECTION] Called for bot ${botId}, ws provided: ${!!ws}`);

    // Clear reconnection state
    this.reconnecting.delete(botId);
    this.reconnectAttempts.delete(botId);

    // Set last reconnect time to now
    this.lastReconnectTime.set(botId, Date.now());

    // Update the activeBots map if a WebSocket is provided
    if (ws) {
      this.activeBots.set(botId, ws);
      console.log(
        `[HANDLE_CONNECTION] Bot ${botId} WebSocket connection established and registered`,
      );
      console.log(`[HANDLE_CONNECTION] Active bots count: ${this.activeBots.size}`);
    } else {
      // If no WebSocket is provided but we're being told the bot is connected,
      // we need to wait for the WebSocket connection to be established
      console.log(
        `[HANDLE_CONNECTION] Bot ${botId} connection reported but WebSocket not yet available`,
      );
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
        await new Promise((r) => setTimeout(r, 5000)); // 5 second delay between bots
      }
    } catch (error) {
      console.error("Failed to start bots:", error);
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
      console.error("Error checking bots:", error);
    }
  }

  /**
   * Clear all reconnection state for a bot, allowing a fresh restart
   */
  public clearReconnectState(botId: string): void {
    this.reconnecting.delete(botId);
    this.reconnectAttempts.delete(botId);
    this.lastReconnectTime.delete(botId);
    console.log(`[BOT_MANAGER] Cleared reconnect state for bot ${botId}`);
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
      console.warn(
        `Maximum reconnect attempts (${this.maxReconnectAttempts}) reached for bot ${botId}`,
      );
      return false;
    }

    // Apply backoff delay based on attempt count
    const backoffDelay = Math.min(700000, this.reconnectDelay * Math.pow(2, attempts));

    // Check if we need to wait before next attempt
    const lastTime = this.lastReconnectTime.get(botId) || 0;
    const timeSinceLastAttempt = Date.now() - lastTime;

    if (timeSinceLastAttempt < backoffDelay) {
      return false;
    }

    try {
      // Mark as reconnecting
      this.reconnecting.add(botId);
      this.lastReconnectTime.set(botId, Date.now());

      console.log(
        `[RECONNECT] Starting reconnect attempt for bot ${botId} (attempt ${attempts + 1}/${this.maxReconnectAttempts})`,
      );

      // Try to launch the bot
      const launched = await this.initializeBot(botId);

      if (launched) {
        console.log(
          `[RECONNECT] Bot ${botId} launched successfully, waiting for WebSocket connection...`,
        );

        // Wait for WebSocket connection (reasonable timeout, e.g., 30 seconds)
        const connectionPromise = new Promise<boolean>((resolve) => {
          const checkInterval = setInterval(() => {
            const hasBot = this.activeBots.has(botId);
            if (hasBot) {
              clearInterval(checkInterval);
              console.log(`[RECONNECT] Bot ${botId} WebSocket connection confirmed!`);
              resolve(true);
            }
          }, 1000);
        });
        let timeoutId: NodeJS.Timeout | undefined;

        const timeoutPromise = new Promise<boolean>((resolve) => {
          timeoutId = setTimeout(() => {
            console.log(
              `[RECONNECT] Bot ${botId} WebSocket connection timeout after ${BOT_CONNECTION_TIMEOUT_DURATION}ms`,
            );
            resolve(false);
          }, BOT_CONNECTION_TIMEOUT_DURATION);
        });

        const connected = await Promise.race([connectionPromise, timeoutPromise]);

        if (connected) {
          // Clear the timeout since connection was successful
          if (timeoutId) {
            clearTimeout(timeoutId);
          }

          // Connection successful
          this.reconnectAttempts.delete(botId);
          console.log(`[RECONNECT] Bot ${botId} successfully reconnected!`);
          return true;
        } else {
          // If we reach here, launching succeeded but WebSocket didn't connect
          console.log(`Bot ${botId} launched but WebSocket connection not established`);
          this.reconnectAttempts.set(botId, attempts + 1);
          return false;
        }
      } else {
        // Launch failed
        console.log(`[RECONNECT] Bot ${botId} launch failed`);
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

    if (!bot.enabled) {
      console.log(`Bot ${bot.name} is disabled, skipping initialization`);
      this.clearReconnectState(botId);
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
    const { ip, adbPort, placeId, linkCode } = validationResult.data;

    try {
      // Connect to device
      const connected = await this.adbService.connectToDevice(ip, adbPort);
      if (!connected) {
        console.error(`Failed to connect to device for bot ${bot.name}`);
        return false;
      }

      // Launch Roblox
      const launched = await this.adbService.launchRoblox(ip, adbPort, placeId, linkCode);
      if (!launched) {
        console.error(`Failed to launch Roblox for bot ${bot.name}`);
        return false;
      }

      // Push Lua script
      const luaPushed = await this.adbService.pushLuaScript(ip, adbPort);
      if (!luaPushed) {
        console.error(`Failed to push Lua script for bot ${bot.name}`);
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
export const botManager = new BotManager(new Map<string, BotWebSocket>());

export const attemptReconnect = async (botId: string): Promise<boolean> => {
  return botManager.tryReconnect(botId);
};

export const handleSuccessfulConnection = (botId: string, ws?: BotWebSocket): void => {
  console.log(`[HANDLE_SUCCESSFUL_CONNECTION] Called for bot ${botId}, ws provided: ${!!ws}`);
  try {
    botManager.handleConnection(botId, ws);
    console.log(
      `[HANDLE_SUCCESSFUL_CONNECTION] Successfully called handleConnection for bot ${botId}`,
    );
  } catch (error) {
    console.error(
      `[HANDLE_SUCCESSFUL_CONNECTION] Error handling connection for bot ${botId}:`,
      error,
    );
  }
};
