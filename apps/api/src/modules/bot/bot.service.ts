import { type Bot, Prisma } from "@bloxswaps/database";
import { PrismaService, PubSubService, RedisService } from "@bloxswaps/nest";
import type { BotLobbyMessage } from "@bloxswaps/pubsub";
import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Subject } from "rxjs";

@Injectable()
export class BotService implements OnModuleInit, OnModuleDestroy {
  private readonly lobbyUpdates = new Subject<BotLobbyMessage>();
  // Broadcast bus consumed by RealtimeService; not user-scoped, every stream gets lobby counts.
  readonly lobbyUpdates$ = this.lobbyUpdates.asObservable();
  private unsubscribeLobby?: () => Promise<void>;

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    private readonly pubSub: PubSubService,
  ) {}

  async onModuleInit() {
    this.unsubscribeLobby = await this.pubSub.subscribe(
      "bot:lobby",
      (message) => this.lobbyUpdates.next(message),
    );
  }

  async onModuleDestroy() {
    await this.unsubscribeLobby?.();
    this.lobbyUpdates.complete();
  }

  async getLobbySnapshot(): Promise<BotLobbyMessage[]> {
    const counts = await this.redis.fetchBotLobbyCounts();
    return Object.entries(counts).map(([botId, playerCount]) => ({
      botId,
      playerCount,
    }));
  }

  /**
   * Live lobby owners, least loaded first, for scanning a user's inventory.
   *
   * Ordered by the same redis bots:load / bots:live source as trade allocation.
   * Offline bots are excluded — a user joining one would sit in an empty server.
   *
   * Lobby owners ONLY. Reading a player's inventory is an executor action, and
   * a screen-reading bot cannot perform it: the panel shows an item's display
   * name but never its type, and inventory resolves on (inGameName, type). This
   * used to return every live bot ordered by load, so the bot handed to a user
   * for an inventory scan was whichever happened to be idlest - and once a
   * screen reader was the idlest, the user was sent to a bot that could not
   * scan them.
   */
  async getInventoryScanBots(tx?: Prisma.TransactionClient) {
    const client = tx || this.prisma;
    const redis = this.redis.getClient();
    const [bots, byLoad, liveBotIds] = await Promise.all([
      client.bot.findMany({
        where: { enabled: true, lobbyOwner: true },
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
