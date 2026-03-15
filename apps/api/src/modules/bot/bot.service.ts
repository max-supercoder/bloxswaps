import { BotTradeStatus, Prisma } from "@bloxswaps/database";
import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class BotService {
  constructor(private prisma: PrismaService) {}

  /**
   * Choose bots ordered by least in-progress load
   */
  async getBotsOrderedByLoad(tx?: Prisma.TransactionClient) {
    const client = tx || this.prisma;
    const [bots, loadCounts] = await Promise.all([
      client.bot.findMany({
        where: { enabled: true },
        select: {
          id: true,
          name: true,
          linkCode: true,
          image: true,
          createdAt: true,
        },
      }),
      client.botTrade.groupBy({
        by: ["botId"],
        where: { status: BotTradeStatus.IN_PROGRESS },
        _count: { botId: true },
      }),
    ]);

    const loadMap = new Map(loadCounts.map((r) => [r.botId, r._count.botId]));

    return bots.sort(
      (a, b) => (loadMap.get(a.id) ?? 0) - (loadMap.get(b.id) ?? 0),
    );
  }
}
