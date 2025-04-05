import { PrismaClient } from '@bloxswaps/database';
import { Bot, BotCookie } from '../../types/structure.types.js';

/**
 * Service for database operations related to bot management
 */
export class BotDatabaseService {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  /**
   * Get bot details by ID
   * @param botId The ID of the bot
   * @returns Bot details including placeId and adbPort
   */
  async getBotById(botId: string): Promise<Bot | null> {
    try {
      const bot = await this.prisma.bot.findUnique({
        where: { id: botId }
      });

      return bot as Bot | null;
    } catch (error) {
      console.error(`Error fetching bot ${botId}:`, error);
      throw error;
    }
  }

  /**
   * Get all active bots
   * @returns List of all bots
   */
  async getAllBots(): Promise<Bot[]> {
    try {
      const bots = await this.prisma.bot.findMany();
      return bots as Bot[];
    } catch (error) {
      console.error('Error fetching all bots:', error);
      throw error;
    }
  }
  async updateBotImage(botId: string, image: string): Promise<void> {
    await this.prisma.bot.update({
      where: { id: botId },
      data: { image }
    });
  }
  /**
   * Get all bots that are lobby owners
   * @returns List of lobby owner bots
   */
  async getLobbyOwner(): Promise<string[]> {
    try {
      const bots = await this.prisma.bot.findMany({
        where: { lobbyOwner: true }
      });
      return bots.map(bot => bot.id);
    } catch (error) {
      console.error('Error fetching lobby owner:', error);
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
          botId: true
        }
      });
      return cookies as BotCookie[];
    } catch (error) {
      console.error(`Error fetching cookies for bot ${botId}:`, error);
      throw error;
    }
  }
} 