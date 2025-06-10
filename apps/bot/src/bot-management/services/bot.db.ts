import { prisma, Bot, BotCookie } from '@bloxswaps/database';

/**
 * Service for database operations related to bot management
 */
export class BotDatabaseService {

  /**
   * Get bot details by ID
   * @param botId The ID of the bot
   * @returns Bot details including placeId and adbPort
   */
  async getBotById(botId: string): Promise<Bot> {
    try {
      const bot = await prisma.bot.findUnique({
        where: { id: botId }
      });

      if (!bot) {
        throw new Error(`Bot not found: ${botId}`);
      }

      return bot;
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
      const bots = await prisma.bot.findMany();
      return bots;
    } catch (error) {
      console.error('Error fetching all bots:', error);
      throw error;
    }
  }

  /**
   * Get all bots that share the same linkcode (same lobby)
   * @param linkCode The linkcode to filter by
   * @returns List of bots with the same linkcode
   */
  async getLobbyBots(linkCode: string): Promise<Bot[]> {
    try {
      const bots = await prisma.bot.findMany({
        where: { linkCode: linkCode }
      });
      return bots;
    } catch (error) {
      console.error(`Error fetching bots by linkcode ${linkCode}:`, error);
      throw error;
    }
  }

  /**
   * Get all bots that are lobby owners
   * @returns List of lobby owner bots
   */
  async getLobbyOwner(): Promise<Bot[]> {
    try {
      const bots = await prisma.bot.findMany({
        where: { lobbyOwner: true }
      });
      return bots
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
      const cookies = await prisma.botCookie.findMany({
        where: { botId },
        select: {
          id: true,
          cookie: true,
          botId: true
        }
      });
      return cookies;
    } catch (error) {
      console.error(`Error fetching cookies for bot ${botId}:`, error);
      throw error;
    }
  }
} 