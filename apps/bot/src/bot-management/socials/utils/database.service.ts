/**
 * Database Service
 * Unified service for all database operations with consistent patterns and error handling
 */

import { Bot, prisma } from '@bloxswaps/database';
import { BotManager } from '../../core/bot.manager.js';
import { NotificationService } from './notification.service.js';

/**
 * Bot update data interface
 */
interface BotUpdateData {
  image?: string;
  name?: string;
  status?: string;
  lastSeen?: Date;
}

/**
 * Unified database service for all bot-related database operations
 * Provides consistent error handling and logging for database interactions
 */
export class DatabaseService {
  private static instance: DatabaseService;
  private readonly notificationService = NotificationService.getInstance();

  /**
   * Get the singleton instance
   */
  static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }

  /**
   * Get database service from BotManager (lazy loading to avoid circular dependency)
   */
  private getBotManagerDb() {
    return BotManager.getInstance().db;
  }

  /**
   * Get a bot by ID with error handling
   * @param botId Bot ID to retrieve
   * @returns Bot data or null if not found
   */
  async getBotById(botId: string): Promise<Bot | null> {
    try {
      const bot = await prisma.bot.findUnique({
        where: { id: botId },
      });
      return bot;
    } catch (error) {
      console.error(`Failed to get bot ${botId}:`, error);
      await this.notificationService.sendErrorNotification(
        'Database - Get Bot',
        error,
        { botId }
      );
      return null;
    }
  }

  /**
   * Get all lobby owner bots
   * @returns Array of lobby owner bots
   */
  async getLobbyOwners(): Promise<Bot[]> {
    try {
      return await this.getBotManagerDb().getLobbyOwner();
    } catch (error) {
      console.error('Failed to get lobby owners:', error);
      await this.notificationService.sendErrorNotification('Database - Get Lobby Owners', error);
      throw error;
    }
  }

  /**
   * Get bot cookies for authentication
   * @param botId Bot ID to get cookies for
   * @returns Array of cookie information
   */
  async getBotCookies(botId: string): Promise<Array<{ id: string; cookie: string }>> {
    try {
      return await this.getBotManagerDb().getBotCookies(botId);
    } catch (error) {
      console.error(`Failed to get cookies for bot ${botId}:`, error);
      await this.notificationService.sendErrorNotification(
        'Database - Get Bot Cookies',
        error,
        { botId }
      );
      return [];
    }
  }

  /**
   * Update bot information
   * @param botId Bot ID to update
   * @param data Data to update
   * @returns Updated bot data or null if failed
   */
  async updateBot(botId: string, data: BotUpdateData): Promise<Bot | null> {
    try {
      const updatedBot = await prisma.bot.update({
        where: { id: botId },
        data,
      });
      return updatedBot;
    } catch (error) {
      console.error(`Failed to update bot ${botId}:`, error);
      await this.notificationService.sendErrorNotification(
        'Database - Update Bot',
        error,
        { botId, updateData: data }
      );
      return null;
    }
  }

  /**
   * Update bot avatar image
   * @param botId Bot ID to update
   * @param imageUrl New image URL
   * @returns True if successful
   */
  async updateBotImage(botId: string, imageUrl: string): Promise<boolean> {
    try {
      await this.updateBot(botId, { image: imageUrl });
      return true;
    } catch (error) {
      console.error(`Failed to update image for bot ${botId}:`, error);
      return false;
    }
  }

  /**
   * Update multiple bot images in batch
   * @param updates Array of bot ID and image URL pairs
   * @returns Number of successful updates
   */
  async updateBotImagesBatch(updates: Array<{ botId: string; imageUrl: string }>): Promise<number> {
    let successCount = 0;

    for (const { botId, imageUrl } of updates) {
      const success = await this.updateBotImage(botId, imageUrl);
      if (success) successCount++;
    }

    return successCount;
  }

  /**
   * Check if a bot exists in the database
   * @param botId Bot ID to check
   * @returns True if bot exists
   */
  async botExists(botId: string): Promise<boolean> {
    try {
      const bot = await prisma.bot.findUnique({
        where: { id: botId },
        select: { id: true },
      });
      return !!bot;
    } catch (error) {
      console.error(`Failed to check if bot ${botId} exists:`, error);
      return false;
    }
  }

  /**
   * Get bots by a custom filter
   * @param whereClause Custom where clause for filtering
   * @returns Array of bots matching the filter
   */
  async getBotsWhere(whereClause: any): Promise<Bot[]> {
    try {
      return await prisma.bot.findMany({
        where: whereClause,
      });
    } catch (error) {
      console.error(`Failed to get bots with filter:`, error);
      await this.notificationService.sendErrorNotification(
        'Database - Get Bots Where',
        error,
        { whereClause }
      );
      return [];
    }
  }

  /**
   * Update bot last seen timestamp
   * @param botId Bot ID to update
   * @returns True if successful
   */
  async updateBotLastSeen(botId: string): Promise<boolean> {
    try {
      await this.updateBot(botId, { lastSeen: new Date() });
      return true;
    } catch (error) {
      console.error(`Failed to update last seen for bot ${botId}:`, error);
      return false;
    }
  }

  /**
   * Get database statistics
   * @returns Database operation statistics
   */
  async getStats() {
    try {
      const totalBots = await prisma.bot.count();
      const lobbyOwners = await this.getLobbyOwners();

      return {
        totalBots,
        lobbyOwnersCount: lobbyOwners.length,
        lastUpdated: new Date().toISOString(),
      };
    } catch (error) {
      console.error('Failed to get database stats:', error);
      return {
        totalBots: 0,
        lobbyOwnersCount: 0,
        lastUpdated: new Date().toISOString(),
      };
    }
  }

  /**
   * Health check for database connection
   * @returns True if database is accessible
   */
  async healthCheck(): Promise<boolean> {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return true;
    } catch (error) {
      console.error('Database health check failed:', error);
      await this.notificationService.sendErrorNotification('Database Health Check', error);
      return false;
    }
  }
}
