import { PrismaClient } from '@prisma/client';
import { Bot } from '../types/structure.types.js';

/**
 * Service for handling database operations related to bots
 */
export class BotDatabaseService {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  /**
   * Get bot details by ID
   * @param botId The ID of the bot
   * @returns Bot details including placeId and port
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

  /**
   * Get all cookies for a specific bot
   * @param botId The ID of the bot
   * @returns Array of cookies associated with the bot
   */
  async getBotCookies(botId: string): Promise<{ id: string, cookie: string }[]> {
    try {
      const cookies = await this.prisma.cookies.findMany({
        where: { botId },
        select: {
          id: true,
          cookie: true
        }
      });
      
      return cookies;
    } catch (error) {
      console.error(`Error retrieving cookies for bot ${botId}:`, error);
      throw error;
    }
  }
  async getMM2Bots(): Promise<Bot[]> {
    try {
      const bots = await this.prisma.bot.findMany({
        where: { game: 'MM2' },
        select: { id: true }
      });
      return bots as Bot[];
    } catch (error) {
      console.error('Error fetching MM2 bots:', error);
      throw error;
    }
  }
  
} 