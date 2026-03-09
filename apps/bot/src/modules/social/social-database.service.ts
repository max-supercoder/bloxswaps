import type { Bot } from "@bloxswaps/database";
import { Injectable, Logger } from "@nestjs/common";
import { BotDatabaseService } from "../bot/bot-database.service";
import { PrismaService } from "../prisma/prisma.service";
import { SocialNotificationService } from "./social-notification.service";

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
 * within the social module.
 * Provides consistent error handling and logging for database interactions
 */
@Injectable()
export class SocialDatabaseService {
  private readonly logger = new Logger(SocialDatabaseService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly botDatabaseService: BotDatabaseService,
    private readonly socialNotificationService: SocialNotificationService,
  ) {}

  /**
   * Get a bot by ID with error handling
   * @param botId Bot ID to retrieve
   * @returns Bot data or null if not found
   */
  async getBotById(botId: string): Promise<Bot | null> {
    try {
      const bot = await this.prisma.bot.findUnique({
        where: { id: botId },
      });
      return bot;
    } catch (error) {
      this.logger.error(`Failed to get bot ${botId}:`, error);
      await this.socialNotificationService.sendErrorNotification(
        "Database - Get Bot",
        error,
        {
          botId,
        },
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
      return await this.botDatabaseService.getLobbyOwner();
    } catch (error) {
      this.logger.error("Failed to get lobby owners:", error);
      await this.socialNotificationService.sendErrorNotification(
        "Database - Get Lobby Owners",
        error,
      );
      throw error;
    }
  }

  /**
   * Get bot cookies for authentication
   * @param botId Bot ID to get cookies for
   * @returns Array of cookie information
   */
  async getBotCookies(
    botId: string,
  ): Promise<Array<{ id: string; cookie: string }>> {
    try {
      return await this.botDatabaseService.getBotCookies(botId);
    } catch (error) {
      this.logger.error(`Failed to get cookies for bot ${botId}:`, error);
      await this.socialNotificationService.sendErrorNotification(
        "Database - Get Bot Cookies",
        error,
        {
          botId,
        },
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
      const updatedBot = await this.prisma.bot.update({
        where: { id: botId },
        data,
      });
      return updatedBot;
    } catch (error) {
      this.logger.error(`Failed to update bot ${botId}:`, error);
      await this.socialNotificationService.sendErrorNotification(
        "Database - Update Bot",
        error,
        {
          botId,
          updateData: data,
        },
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
      this.logger.error(`Failed to update image for bot ${botId}:`, error);
      return false;
    }
  }

  /**
   * Update multiple bot images in batch
   * @param updates Array of bot ID and image URL pairs
   * @returns Number of successful updates
   */
  async updateBotImagesBatch(
    updates: Array<{ botId: string; imageUrl: string }>,
  ): Promise<number> {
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
      const bot = await this.prisma.bot.findUnique({
        where: { id: botId },
        select: { id: true },
      });
      return !!bot;
    } catch (error) {
      this.logger.error(`Failed to check if bot ${botId} exists:`, error);
      return false;
    }
  }

  /**
   * Get bots by a custom filter
   * @param whereClause Custom where clause for filtering
   * @returns Array of bots matching the filter
   */
  async getBotsWhere(whereClause: Record<string, unknown>): Promise<Bot[]> {
    try {
      return await this.prisma.bot.findMany({
        where: whereClause,
      });
    } catch (error) {
      this.logger.error(`Failed to get bots with filter:`, error);
      await this.socialNotificationService.sendErrorNotification(
        "Database - Get Bots Where",
        error,
        {
          whereClause,
        },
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
      this.logger.error(`Failed to update last seen for bot ${botId}:`, error);
      return false;
    }
  }

  /**
   * Get database statistics
   * @returns Database operation statistics
   */
  async getStats() {
    try {
      const totalBots = await this.prisma.bot.count();
      const lobbyOwners = await this.getLobbyOwners();

      return {
        totalBots,
        lobbyOwnersCount: lobbyOwners.length,
        lastUpdated: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error("Failed to get database stats:", error);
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
      await this.prisma.$queryRaw`SELECT 1`;
      return true;
    } catch (error) {
      this.logger.error("Database health check failed:", error);
      await this.socialNotificationService.sendErrorNotification(
        "Database Health Check",
        error,
      );
      return false;
    }
  }
}
