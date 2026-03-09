import { BotTradeStatus, Prisma } from '@bloxswaps/database';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class BotService {
  constructor(private prisma: PrismaService) {}

  /**
   * Choose bots ordered by least in-progress load
   */
  async getBotsOrderedByLoad(tx?: Prisma.TransactionClient): Promise<
    (Prisma.BotGetPayload<{
      select: {
        id: true;
        name: true;
        linkCode: true;
        image: true;
        createdAt: true;
        inventories: { select: { itemDetailsId: true; quantity: true } };
      };
    }> & { load: number })[]
  > {
    const client = tx || this.prisma;
    const [bots, inProgress] = await Promise.all([
      client.bot.findMany({
        where: { enabled: true },
        select: {
          id: true,
          name: true,
          linkCode: true,
          image: true,
          createdAt: true,
          inventories: {
            select: { itemDetailsId: true, quantity: true },
          },
        },
      }),
      client.botTrade.findMany({
        where: { status: BotTradeStatus.IN_PROGRESS },
        select: { botId: true },
      }),
    ]);

    const loadMap = new Map<string, number>();
    for (const row of inProgress) {
      loadMap.set(row.botId, (loadMap.get(row.botId) ?? 0) + 1);
    }

    return bots
      .map((b) => ({
        ...b,
        load: loadMap.get(b.id) ?? 0,
      }))
      .sort((a, b) => a.load - b.load);
  }
}
