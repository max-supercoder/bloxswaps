import { type Bot, Prisma } from "@bloxswaps/database";
import { PrismaService, RedisService } from "@bloxswaps/nest";
import { Injectable } from "@nestjs/common";

@Injectable()
export class BotService {
  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  /**
   * Choose live (websocket-connected) bots ordered by least in-progress load,
   * using the same redis bots:load / bots:live source as trade allocation.
   * Offline bots are excluded — a user joining one would sit in an empty server.
   */
  async getBotsOrderedByLoad(tx?: Prisma.TransactionClient) {
    const client = tx || this.prisma;
    const redis = this.redis.getClient();
    const [bots, byLoad, liveBotIds] = await Promise.all([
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
      redis.zRange("bots:load", 0, -1),
      redis.sMembers("bots:live"),
    ]);

    // getClient() is loosely typed (any), so pin the redis results to Bot["id"].
    const loadOrder: Bot["id"][] = byLoad;
    const live = new Set<Bot["id"]>(liveBotIds);
    const botById = new Map<Bot["id"], (typeof bots)[number]>(
      bots.map((bot) => [bot.id, bot]),
    );

    return loadOrder
      .filter((id) => live.has(id))
      .map((id) => botById.get(id))
      .filter((bot) => bot !== undefined);
  }
}
