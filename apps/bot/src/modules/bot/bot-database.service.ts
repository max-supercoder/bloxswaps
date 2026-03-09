import type { Bot, BotCookie } from "@bloxswaps/database";
import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

/**
 * Service for database operations related to bot management
 */
@Injectable()
export class BotDatabaseService {
  private readonly logger = new Logger(BotDatabaseService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get bot details by ID
   * @param botId The ID of the bot
   * @returns Bot details including placeId and adbPort
   */
  async getBotById(botId: string): Promise<Bot | null> {
    try {
      const bot = await this.prisma.bot.findUnique({
        where: { id: botId },
      });

      return bot;
    } catch (error) {
      this.logger.error(`Error fetching bot ${botId}:`, error);
      throw error;
    }
  }

  /**
   * Get all active bots
   * @returns List of all bots
   */
  async getAllBots(): Promise<Bot[]> {
    try {
      const bots = await this.prisma.bot.findMany({
        where: { enabled: true },
      });
      return bots;
    } catch (error) {
      this.logger.error("Error fetching all bots:", error);
      throw error;
    }
  }

  /**
   * Get all bots that are lobby owners
   * @returns List of lobby owner bots
   */
  async getLobbyOwner(): Promise<Bot[]> {
    try {
      const bots = await this.prisma.bot.findMany({
        where: { lobbyOwner: true },
      });
      return bots;
    } catch (error) {
      this.logger.error("Error fetching lobby owner:", error);
      throw error;
    }
  }

  /**
   * Update the link code for a bot after VIP server reset
   */
  async updateLinkCode(botId: string, linkCode: string): Promise<void> {
    try {
      await this.prisma.bot.update({
        where: { id: botId },
        data: { linkCode },
      });
    } catch (error) {
      this.logger.error(`Error updating link code for bot ${botId}:`, error);
      throw error;
    }
  }

  /**
   * Disable a bot by setting enabled to false
   */
  async disableBot(botId: string): Promise<void> {
    try {
      await this.prisma.bot.update({
        where: { id: botId },
        data: { enabled: false },
      });
      this.logger.warn(`Bot ${botId} has been disabled`);
    } catch (error) {
      this.logger.error(`Error disabling bot ${botId}:`, error);
      throw error;
    }
  }

  /**
   * Get all cookies for a specific bot
   * @param botId The ID of the bot
   * @returns Array of cookies associated with the bot
   */
  async getBotCookies(botId: string): Promise<BotCookie[]> {
    try {
      const cookies = await this.prisma.botCookie.findMany({
        where: { botId },
        select: {
          id: true,
          cookie: true,
          botId: true,
        },
      });
      return cookies;
    } catch (error) {
      this.logger.error(`Error fetching cookies for bot ${botId}:`, error);
      throw error;
    }
  }
}
